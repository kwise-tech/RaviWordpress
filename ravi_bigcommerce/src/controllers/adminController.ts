import { Request, Response } from 'express';
import { z } from 'zod';
import { getSettings, updateSettings } from '../services/settingsService';
import { listLogs, deleteLogs } from '../services/otpLogService';
import { clearCountryCodesCache } from '../services/authyoService';

const updateSettingsSchema = z.object({
  enableLogin: z.boolean().optional(),
  enableRegistration: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  whatsappEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  voiceEnabled: z.boolean().optional(),
  fallbackEnabled: z.boolean().optional(),
  priorityMethod: z.enum(['whatsapp', 'sms', 'voice']).optional(),
  otpLength: z.number().int().min(4).max(8).optional(),
  otpExpiry: z.number().int().min(10).max(600).optional(),
  bypassEnabled: z.boolean().optional(),
  testPhones: z.array(z.string()).optional(),
  testEmails: z.array(z.string()).optional(),
  defaultCountry: z.string().min(1).max(5).optional(),
  authyoAppId: z.string().optional(),
  authyoClientId: z.string().optional(),
  authyoClientSecret: z.string().optional(),
});

export const fetchSettings = async (req: Request, res: Response): Promise<void> => {
  const storeHash = req.adminSession?.storeHash;
  if (!storeHash) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const settings = await getSettings(storeHash);
  res.json({ success: true, data: settings });
};

export const saveSettings = async (req: Request, res: Response): Promise<void> => {
  const storeHash = req.adminSession?.storeHash;
  if (!storeHash) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: 'Invalid payload', errors: parsed.error.issues });
    return;
  }

  const data = parsed.data;
  const payload: Record<string, unknown> = {};

  if (typeof data.enableLogin === 'boolean') payload.enableLogin = data.enableLogin;
  if (typeof data.enableRegistration === 'boolean')
    payload.enableRegistration = data.enableRegistration;
  if (typeof data.emailEnabled === 'boolean') payload.emailEnabled = data.emailEnabled;
  if (typeof data.whatsappEnabled === 'boolean') payload.whatsappEnabled = data.whatsappEnabled;
  if (typeof data.smsEnabled === 'boolean') payload.smsEnabled = data.smsEnabled;
  if (typeof data.voiceEnabled === 'boolean') payload.voiceEnabled = data.voiceEnabled;
  if (typeof data.fallbackEnabled === 'boolean') payload.fallbackEnabled = data.fallbackEnabled;
  if (typeof data.bypassEnabled === 'boolean') payload.bypassEnabled = data.bypassEnabled;
  if (data.priorityMethod) payload.priorityMethod = data.priorityMethod;
  if (typeof data.otpLength === 'number') payload.otpLength = data.otpLength;
  if (typeof data.otpExpiry === 'number') payload.otpExpiry = data.otpExpiry;
  if (data.defaultCountry) payload.defaultCountry = data.defaultCountry;
  if (Array.isArray(data.testPhones)) payload.testPhones = data.testPhones;
  if (Array.isArray(data.testEmails)) payload.testEmails = data.testEmails;
  if (typeof data.authyoAppId === 'string') payload.authyoAppId = data.authyoAppId;
  if (typeof data.authyoClientId === 'string') payload.authyoClientId = data.authyoClientId;
  if (typeof data.authyoClientSecret === 'string')
    payload.authyoClientSecret = data.authyoClientSecret;

  await updateSettings(storeHash, payload);
  const updated = await getSettings(storeHash);
  res.json({ success: true, data: updated });
};

export const fetchLogs = async (req: Request, res: Response): Promise<void> => {
  const storeHash = req.adminSession?.storeHash;
  if (!storeHash) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const page = Number(req.query.page ?? 1);
  const perPage = Number(req.query.perPage ?? 20);

  const data = await listLogs(storeHash, { page, perPage });
  res.json({ success: true, data });
};

const deleteLogsSchema = z.object({
  ids: z.union([z.array(z.number().int()), z.literal('all')]),
});

export const removeLogs = async (req: Request, res: Response): Promise<void> => {
  const storeHash = req.adminSession?.storeHash;
  if (!storeHash) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const parsed = deleteLogsSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: 'Invalid payload', errors: parsed.error.issues });
    return;
  }

  const deleted = await deleteLogs(storeHash, parsed.data.ids);
  res.json({ success: true, deleted });
};

export const clearCountryCache = async (req: Request, res: Response): Promise<void> => {
  const storeHash = req.adminSession?.storeHash;
  if (!storeHash) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  await clearCountryCodesCache(storeHash);
  res.json({ success: true, message: 'Country cache cleared' });
};
