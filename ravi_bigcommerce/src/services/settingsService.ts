import { db } from '../config/database';
import logger from '../config/logger';
import { StoreSettings } from '../types';
import { encrypt, decrypt } from '../utils/crypto';
import { sanitizeList } from '../utils/store';

const SETTINGS_TABLE = 'settings';

const mapSettingsRow = (row: any): StoreSettings => ({
  storeHash: row.store_hash,
  enableLogin: Boolean(row.enable_login),
  enableRegistration: Boolean(row.enable_registration),
  emailEnabled: Boolean(row.email_enabled),
  whatsappEnabled: Boolean(row.whatsapp_enabled),
  smsEnabled: Boolean(row.sms_enabled),
  voiceEnabled: Boolean(row.voice_enabled),
  fallbackEnabled: Boolean(row.fallback_enabled),
  priorityMethod: row.priority_method,
  otpLength: Number(row.otp_length),
  otpExpiry: Number(row.otp_expiry),
  bypassEnabled: Boolean(row.bypass_enabled),
  testPhones: sanitizeList(row.test_phones),
  testEmails: sanitizeList(row.test_emails),
  defaultCountry: row.default_country ?? '91',
  authyoAppId: row.authyo_app_id,
  authyoClientId: row.authyo_client_id,
  authyoClientSecret: decrypt(row.authyo_client_secret),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const DEFAULT_SETTINGS: Omit<
  StoreSettings,
  'storeHash' | 'authyoAppId' | 'authyoClientId' | 'authyoClientSecret' | 'createdAt' | 'updatedAt'
> = {
  enableLogin: true,
  enableRegistration: true,
  emailEnabled: true,
  whatsappEnabled: false,
  smsEnabled: false,
  voiceEnabled: false,
  fallbackEnabled: true,
  priorityMethod: 'whatsapp',
  otpLength: 6,
  otpExpiry: 300,
  bypassEnabled: false,
  testPhones: [],
  testEmails: [],
  defaultCountry: '91',
};

export const getSettings = async (storeHash: string): Promise<StoreSettings> => {
  const row = await db(SETTINGS_TABLE).where({ store_hash: storeHash }).first();
  if (row) {
    return mapSettingsRow(row);
  }

  logger.info({ storeHash }, '[settingsService] no settings found, creating defaults');
  await ensureDefaultSettings(storeHash);
  const created = await db(SETTINGS_TABLE).where({ store_hash: storeHash }).first();
  if (!created) {
    throw new Error('Unable to create default settings');
  }
  return mapSettingsRow(created);
};

export const ensureDefaultSettings = async (storeHash: string): Promise<void> => {
  const existing = await db(SETTINGS_TABLE).where({ store_hash: storeHash }).first();
  if (existing) {
    return;
  }
  await db(SETTINGS_TABLE).insert({
    store_hash: storeHash,
    enable_login: DEFAULT_SETTINGS.enableLogin,
    enable_registration: DEFAULT_SETTINGS.enableRegistration,
    email_enabled: DEFAULT_SETTINGS.emailEnabled,
    whatsapp_enabled: DEFAULT_SETTINGS.whatsappEnabled,
    sms_enabled: DEFAULT_SETTINGS.smsEnabled,
    voice_enabled: DEFAULT_SETTINGS.voiceEnabled,
    fallback_enabled: DEFAULT_SETTINGS.fallbackEnabled,
    priority_method: DEFAULT_SETTINGS.priorityMethod,
    otp_length: DEFAULT_SETTINGS.otpLength,
    otp_expiry: DEFAULT_SETTINGS.otpExpiry,
    bypass_enabled: DEFAULT_SETTINGS.bypassEnabled,
    test_phones: null,
    test_emails: null,
    default_country: DEFAULT_SETTINGS.defaultCountry,
    created_at: db.fn.now(),
    updated_at: db.fn.now(),
  });
};

export const updateSettings = async (
  storeHash: string,
  settings: Partial<StoreSettings>,
): Promise<void> => {
  const payload: Record<string, unknown> = {
    updated_at: db.fn.now(),
  };

  if (settings.enableLogin !== undefined) payload.enable_login = settings.enableLogin;
  if (settings.enableRegistration !== undefined)
    payload.enable_registration = settings.enableRegistration;
  if (settings.emailEnabled !== undefined) payload.email_enabled = settings.emailEnabled;
  if (settings.whatsappEnabled !== undefined)
    payload.whatsapp_enabled = settings.whatsappEnabled;
  if (settings.smsEnabled !== undefined) payload.sms_enabled = settings.smsEnabled;
  if (settings.voiceEnabled !== undefined) payload.voice_enabled = settings.voiceEnabled;
  if (settings.fallbackEnabled !== undefined)
    payload.fallback_enabled = settings.fallbackEnabled;
  if (settings.priorityMethod) payload.priority_method = settings.priorityMethod;
  if (settings.otpLength !== undefined) payload.otp_length = settings.otpLength;
  if (settings.otpExpiry !== undefined) payload.otp_expiry = settings.otpExpiry;
  if (settings.bypassEnabled !== undefined) payload.bypass_enabled = settings.bypassEnabled;
  if (settings.testPhones) payload.test_phones = settings.testPhones.join('\n');
  if (settings.testEmails) payload.test_emails = settings.testEmails.join('\n');
  if (settings.defaultCountry) payload.default_country = settings.defaultCountry;
  if (settings.authyoAppId !== undefined) payload.authyo_app_id = settings.authyoAppId;
  if (settings.authyoClientId !== undefined) payload.authyo_client_id = settings.authyoClientId;
  if (settings.authyoClientSecret !== undefined)
    payload.authyo_client_secret = encrypt(settings.authyoClientSecret);

  await db(SETTINGS_TABLE).where({ store_hash: storeHash }).update(payload);
};
