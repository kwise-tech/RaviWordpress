import axios from 'axios';
import crypto from 'crypto';
import { env } from '../config/env';
import logger from '../config/logger';
import {
  AuthyoOtpResponse,
  StoreSettings,
  DeliveryMethod,
  AuthyoConfigRequest,
  AuthyoVerifyRequest,
} from '../types';
import { getCountries, clearCountryCache } from './countryService';
import { normalizeDeliveryMethod } from './bigCommerceService';

const HTTP_TIMEOUT = 30000;

const sanitizePhone = (input: string): string => input.replace(/[^\d+]/g, '');

const isEmail = (identifier: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim());

const isPhone = (identifier: string): boolean => /^\+?\d{7,15}$/.test(sanitizePhone(identifier));

const normalizePhone = async (settings: StoreSettings, identifier: string): Promise<string> => {
  const clean = sanitizePhone(identifier);
  if (clean.startsWith('+')) {
    return clean;
  }

  // Attempt to detect country using prefix heuristics
  const countries = await getCountries(settings.storeHash);
  const candidate = countries.find((country) => clean.startsWith(country.code));
  if (candidate) {
    return `+${clean}`;
  }

  return `+${settings.defaultCountry}${clean}`;
};

const shouldBypassOtp = (settings: StoreSettings, identifier: string): boolean => {
  if (!settings.bypassEnabled) {
    return false;
  }

  if (isEmail(identifier)) {
    const normalized = identifier.trim().toLowerCase();
    return settings.testEmails.map((item) => item.toLowerCase()).includes(normalized);
  }

  const phone = sanitizePhone(identifier);
  return settings.testPhones.map(sanitizePhone).includes(phone);
};

const getEnabledMethods = (settings: StoreSettings): DeliveryMethod[] => {
  const methods: DeliveryMethod[] = [];
  if (settings.priorityMethod && settings[`${settings.priorityMethod}Enabled` as const]) {
    methods.push(settings.priorityMethod);
  }

  (['whatsapp', 'sms', 'voice'] as DeliveryMethod[]).forEach((method) => {
    if (settings[`${method}Enabled` as const] && !methods.includes(method)) {
      methods.push(method);
    }
  });

  if (methods.length === 0) {
    methods.push('sms');
  }

  return methods;
};

const buildAuthyoHeaders = (settings: StoreSettings) => {
  if (!settings.authyoClientId || !settings.authyoClientSecret) {
    throw new Error('Authyo credentials are not configured');
  }
  return {
    clientId: settings.authyoClientId,
    clientSecret: settings.authyoClientSecret,
  };
};

const mapMethodForApi = (method: DeliveryMethod): string => {
  if (method === 'voice') {
    return 'voicecall';
  }
  return method;
};

const sendOtpRequest = async (
  settings: StoreSettings,
  identifier: string,
  method: DeliveryMethod,
): Promise<AuthyoOtpResponse> => {
  const params: Record<string, string | number> = {
    to: identifier,
    expiry: settings.otpExpiry,
    otpLength: settings.otpLength,
    authWay: mapMethodForApi(method),
  };

  const response = await axios.get(`${env.authyoBaseUrl}/auth/sendotp`, {
    headers: buildAuthyoHeaders(settings),
    params,
    timeout: HTTP_TIMEOUT,
  });

  const data = response.data;

  const maskId =
    data?.data?.results?.[0]?.maskId ??
    data?.data?.maskId ??
    data?.maskId ??
    data?.result?.maskId ??
    crypto.randomBytes(8).toString('hex');

  const authType =
    data?.data?.results?.[0]?.authType ??
    data?.data?.results?.[0]?.method ??
    data?.data?.authType ??
    data?.data?.method ??
    data?.authType ??
    data?.method;

  return {
    maskId,
    method: normalizeDeliveryMethod(authType ?? method),
    message: data?.message ?? 'OTP sent successfully',
  };
};

export const sendOtp = async (
  settings: StoreSettings,
  request: AuthyoConfigRequest,
): Promise<AuthyoOtpResponse> => {
  const identifier = request.identifier.trim();

  if (!identifier) {
    throw new Error('Identifier is required');
  }

  if (isEmail(identifier)) {
    if (!settings.emailEnabled) {
      throw new Error('Email OTP is disabled');
    }
  } else if (isPhone(identifier)) {
    if (!settings.smsEnabled && !settings.whatsappEnabled && !settings.voiceEnabled) {
      throw new Error('No mobile delivery methods are enabled');
    }
  } else {
    throw new Error('Please provide a valid email address or mobile number');
  }

  if (shouldBypassOtp(settings, identifier)) {
    const maskId = `bypass_${crypto.createHash('sha1').update(identifier).digest('hex')}`;
    return {
      maskId,
      method: isEmail(identifier) ? 'email' : settings.priorityMethod,
      message: 'OTP bypassed for testing',
    };
  }

  const deliveryMethods =
    request.method && !isEmail(identifier)
      ? [normalizeDeliveryMethod(request.method)]
      : getEnabledMethods(settings);

  // If identifier is phone, ensure formatted
  const formattedIdentifier = isEmail(identifier)
    ? identifier
    : await normalizePhone(settings, identifier);

  let lastError: Error | null = null;
  for (const method of deliveryMethods) {
    try {
      const result = await sendOtpRequest(settings, formattedIdentifier, method);
      return result;
    } catch (error) {
      lastError = error as Error;
      logger.warn(
        { error, method, identifier },
        '[authyoService] OTP send failed, trying fallback method',
      );
      continue;
    }
  }

  throw lastError ?? new Error('Failed to send OTP');
};

export const resendFallbackOtp = async (
  settings: StoreSettings,
  request: AuthyoConfigRequest,
): Promise<AuthyoOtpResponse> => {
  if (!settings.fallbackEnabled) {
    throw new Error('Fallback methods are disabled');
  }

  const identifier = request.identifier.trim();
  if (isEmail(identifier)) {
    throw new Error('Fallback methods are only available for mobile numbers');
  }

  const formattedIdentifier = await normalizePhone(settings, identifier);
  const method = request.method ?? settings.priorityMethod;

  return sendOtpRequest(settings, formattedIdentifier, normalizeDeliveryMethod(method));
};

export const verifyOtp = async (
  settings: StoreSettings,
  request: AuthyoVerifyRequest,
): Promise<boolean> => {
  const identifier = request.identifier.trim();

  if (shouldBypassOtp(settings, identifier)) {
    return true;
  }

  const response = await axios.get(`${env.authyoBaseUrl}/auth/verifyotp`, {
    headers: buildAuthyoHeaders(settings),
    params: {
      maskId: request.maskId,
      otp: request.otp,
    },
    timeout: HTTP_TIMEOUT,
  });

  const data = response.data;

  if (data?.success === true || data?.status === 'verified' || data?.data?.success === true) {
    return true;
  }

  const message =
    data?.message ??
    data?.data?.message ??
    data?.error ??
    'OTP verification failed. Please try again.';
  throw new Error(message);
};

export const getAvailableFallbackMethods = (settings: StoreSettings): DeliveryMethod[] => {
  const methods: DeliveryMethod[] = [];
  if (settings.smsEnabled) methods.push('sms');
  if (settings.whatsappEnabled) methods.push('whatsapp');
  if (settings.voiceEnabled) methods.push('voice');

  return methods;
};

export const clearCountryCodesCache = async (storeHash: string): Promise<void> => {
  await clearCountryCache(storeHash);
};
