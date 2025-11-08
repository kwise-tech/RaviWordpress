import { DeliveryMethod, RegistrationPayload, VerificationResult } from '../types';
import { getSettings } from './settingsService';
import {
  sendOtp,
  resendFallbackOtp,
  verifyOtp,
  getAvailableFallbackMethods,
} from './authyoService';
import {
  withBigCommerceStore,
  getCustomerByEmail,
  getCustomerByPhone,
  createCustomer,
  generateLoginToken,
  buildLoginRedirectUrl,
  normalizeDeliveryMethod,
} from './bigCommerceService';
import { logOtpEvent } from './otpLogService';
import SlidingWindowRateLimiter from '../utils/rateLimiter';

interface SendOtpResult {
  maskId: string;
  method: DeliveryMethod | 'unknown';
  message: string;
  fallbackMethods: DeliveryMethod[];
}

const loginLimiter = new SlidingWindowRateLimiter({
  windowInSeconds: 600,
  maxAttempts: 5,
});

const registerLimiter = new SlidingWindowRateLimiter({
  windowInSeconds: 600,
  maxAttempts: 5,
});

const buildRateKey = (storeHash: string, identifier: string, ip: string, action: string): string =>
  `${storeHash}:${action}:${identifier}:${ip}`;

const isEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const sanitizePhone = (value: string): string => value.replace(/[^\d+]/g, '');

const resolveIdentifier = (
  identifier: string,
): { type: 'email' | 'phone'; value: string } | null => {
  const trimmed = identifier.trim();
  if (!trimmed) {
    return null;
  }

  if (isEmail(trimmed)) {
    return { type: 'email', value: trimmed.toLowerCase() };
  }

  const phone = sanitizePhone(trimmed);
  if (phone.length >= 7) {
    return { type: 'phone', value: phone };
  }

  return null;
};

const ensureRateLimit = (
  limiter: SlidingWindowRateLimiter,
  key: string,
): { allowed: boolean; retryAfter: number } => {
  const allowed = limiter.isAllowed(key);
  if (!allowed) {
    return { allowed: false, retryAfter: limiter.getTimeUntilReset(key) };
  }
  return { allowed: true, retryAfter: 0 };
};

export const handleSendOtp = async (
  storeHash: string,
  identifier: string,
  action: 'login' | 'register',
  method: DeliveryMethod | undefined,
  ipAddress: string,
): Promise<SendOtpResult> => {
  const idInfo = resolveIdentifier(identifier);
  if (!idInfo) {
    throw new Error('Please provide a valid email address or mobile number.');
  }

  const limiter = action === 'login' ? loginLimiter : registerLimiter;
  const rateKey = buildRateKey(storeHash, idInfo.value, ipAddress, action);
  const { allowed, retryAfter } = ensureRateLimit(limiter, rateKey);
  if (!allowed) {
    throw new Error(`Too many attempts. Try again in ${retryAfter} seconds.`);
  }

  const settings = await getSettings(storeHash);

  const sendPayload =
    method !== undefined
      ? { identifier, action, method }
      : { identifier, action };

  const result = await sendOtp(settings, sendPayload);

  await logOtpEvent({
    storeHash,
    identifier,
    status: 'otp_sent',
    method: normalizeDeliveryMethod(result.method),
    ipAddress,
  });

  const fallbackMethods = settings.fallbackEnabled
    ? getAvailableFallbackMethods(settings)
    : [];

  return {
    maskId: result.maskId,
    method: normalizeDeliveryMethod(result.method),
    message: result.message,
    fallbackMethods,
  };
};

export const handleResendFallback = async (
  storeHash: string,
  identifier: string,
  method: DeliveryMethod,
  ipAddress: string,
): Promise<SendOtpResult> => {
  const settings = await getSettings(storeHash);
  const result = await resendFallbackOtp(settings, {
    identifier,
    action: 'login',
    method,
  });

  await logOtpEvent({
    storeHash,
    identifier,
    status: 'fallback_sent',
    method: normalizeDeliveryMethod(result.method),
    ipAddress,
  });

  const fallbackMethods = getAvailableFallbackMethods(settings);

  return {
    maskId: result.maskId,
    method: normalizeDeliveryMethod(result.method),
    message: result.message,
    fallbackMethods,
  };
};

const findCustomer = async (
  storeHash: string,
  identifier: string,
  type: 'email' | 'phone',
) =>
  withBigCommerceStore(storeHash, async (store) => {
    if (type === 'email') {
      return getCustomerByEmail(store, identifier);
    }
    return getCustomerByPhone(store, identifier);
  });

const createCustomerAndLogin = async (
  storeHash: string,
  payload: RegistrationPayload,
): Promise<VerificationResult> => {
  return withBigCommerceStore(storeHash, async (store) => {
    const customer = await createCustomer(store, payload);
    const token = await generateLoginToken(store, customer.id);
    const redirectUrl = buildLoginRedirectUrl(store, token);
    return {
      success: true,
      message: 'Registration successful',
      loginRedirectUrl: redirectUrl,
    };
  });
};

export const handleVerifyLoginOtp = async (
  storeHash: string,
  identifier: string,
  otp: string,
  maskId: string,
  ipAddress: string,
): Promise<VerificationResult> => {
  const idInfo = resolveIdentifier(identifier);
  if (!idInfo) {
    throw new Error('Invalid identifier provided');
  }

  const settings = await getSettings(storeHash);

  const customer = await findCustomer(storeHash, idInfo.value, idInfo.type);
  if (!customer) {
    throw new Error('No account found with this email or phone number.');
  }

  await verifyOtp(settings, {
    identifier,
    otp,
    maskId,
    action: 'login',
  });

  await logOtpEvent({
    storeHash,
    identifier,
    status: 'login_success',
    method: 'unknown',
    ipAddress,
    userId: customer.id,
  });

  return withBigCommerceStore(storeHash, async (store) => {
    const token = await generateLoginToken(store, customer.id);
    const redirectUrl = buildLoginRedirectUrl(store, token);
    return {
      success: true,
      message: 'Login successful',
      loginRedirectUrl: redirectUrl,
    };
  });
};

export const handleVerifyRegistrationOtp = async (
  storeHash: string,
  identifier: string,
  otp: string,
  maskId: string,
  registration: RegistrationPayload,
  ipAddress: string,
): Promise<VerificationResult> => {
  const idInfo = resolveIdentifier(identifier);
  if (!idInfo) {
    throw new Error('Invalid identifier provided');
  }

  const settings = await getSettings(storeHash);

  // Ensure no existing customer
  const existing = await findCustomer(storeHash, idInfo.value, idInfo.type);
  if (existing) {
    throw new Error('An account already exists with this email or phone number.');
  }

  await verifyOtp(settings, {
    identifier,
    otp,
    maskId,
    action: 'register',
  });

  await logOtpEvent({
    storeHash,
    identifier,
    status: 'registration_verified',
    method: 'unknown',
    ipAddress,
  });

  const payload: RegistrationPayload = {
    ...registration,
  };

  if (idInfo.type === 'phone') {
    payload.phone = sanitizePhone(identifier);
    if (!payload.email) {
      payload.email = `${payload.phone}@authyo.local`;
    }
  } else {
    payload.email = identifier.toLowerCase();
  }

  return createCustomerAndLogin(storeHash, payload);
};
