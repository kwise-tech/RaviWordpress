export type DeliveryMethod = 'email' | 'sms' | 'whatsapp' | 'voice';

export interface StoreRecord {
  storeHash: string;
  scope: string;
  context: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiresAt: number | null;
  storeDomain: string | null;
  channelId: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreSettings {
  storeHash: string;
  enableLogin: boolean;
  enableRegistration: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  voiceEnabled: boolean;
  fallbackEnabled: boolean;
  priorityMethod: DeliveryMethod;
  otpLength: number;
  otpExpiry: number;
  bypassEnabled: boolean;
  testPhones: string[];
  testEmails: string[];
  defaultCountry: string;
  authyoAppId: string | null;
  authyoClientId: string | null;
  authyoClientSecret: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OtpLogEntry {
  id?: number;
  storeHash: string;
  identifier: string;
  status: string;
  method: DeliveryMethod | 'unknown';
  ipAddress: string;
  userId?: number | null;
  createdAt?: string;
  metadata?: Record<string, unknown> | null;
}

export interface CountryRecord {
  name: string;
  countryCode: string;
  code: string;
  phoneLength: number | null;
}

export interface AuthyoOtpResponse {
  maskId: string;
  method: DeliveryMethod | 'unknown';
  message: string;
}

export interface AuthyoConfigRequest {
  identifier: string;
  method?: DeliveryMethod;
  action: 'login' | 'register';
}

export interface AuthyoVerifyRequest extends AuthyoConfigRequest {
  otp: string;
  maskId: string;
}

export interface RegistrationPayload {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  password?: string;
  acceptsMarketing?: boolean;
}

export interface VerificationResult {
  success: boolean;
  message: string;
  loginRedirectUrl?: string;
}

export interface CountryCacheRecord {
  storeHash: string;
  payload: string;
  expiresAt: string;
  createdAt?: string;
}

export interface ScriptRegistrationRecord {
  storeHash: string;
  scriptId: number;
  version: string;
  lastSyncedAt: string;
}
