import { Request, Response } from 'express';
import { z } from 'zod';
import { handleSendOtp, handleResendFallback, handleVerifyLoginOtp, handleVerifyRegistrationOtp } from '../services/otpFlowService';
import { getCountries } from '../services/countryService';
import { DeliveryMethod, RegistrationPayload } from '../types';

const sendOtpSchema = z.object({
  identifier: z.string(),
  action: z.enum(['login', 'register']),
  method: z.enum(['email', 'sms', 'whatsapp', 'voice']).optional(),
});

const resendSchema = z.object({
  identifier: z.string(),
  method: z.enum(['sms', 'whatsapp', 'voice']),
});

const verifySchema = z.object({
  identifier: z.string(),
  otp: z.string(),
  maskId: z.string(),
  action: z.enum(['login', 'register']),
  registration: z
    .object({
      email: z.string().optional(),
      phone: z.string().optional(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      password: z.string().optional(),
      acceptsMarketing: z.boolean().optional(),
    })
    .optional(),
});

const getStoreHashParam = (req: Request): string | null => {
  const { storeHash } = req.params as { storeHash?: string };
  return storeHash ?? null;
};

const getClientIp = (req: Request): string => {
  const forwarded = req.headers['x-forwarded-for'];
  const real = req.headers['x-real-ip'];
  const candidate =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded) ??
    (Array.isArray(real) ? real[0] : real);
  if (typeof candidate === 'string' && candidate.length > 0) {
    const first = candidate.split(',')[0];
    if (first) {
      return first.trim();
    }
  }
  return req.socket.remoteAddress ?? '0.0.0.0';
};

export const sendOtpHandler = async (req: Request, res: Response): Promise<void> => {
  const storeHash = getStoreHashParam(req);
  if (!storeHash) {
    res.status(400).json({ success: false, message: 'Missing store hash' });
    return;
  }

  const parsed = sendOtpSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: 'Invalid payload', errors: parsed.error.issues });
    return;
  }

  try {
    const result = await handleSendOtp(
      storeHash,
      parsed.data.identifier,
      parsed.data.action,
      parsed.data.method,
      getClientIp(req),
    );
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: (error as Error).message });
  }
};

export const resendOtpHandler = async (req: Request, res: Response): Promise<void> => {
  const storeHash = getStoreHashParam(req);
  if (!storeHash) {
    res.status(400).json({ success: false, message: 'Missing store hash' });
    return;
  }

  const parsed = resendSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: 'Invalid payload', errors: parsed.error.issues });
    return;
  }

  try {
    const result = await handleResendFallback(
      storeHash,
      parsed.data.identifier,
      parsed.data.method as DeliveryMethod,
      getClientIp(req),
    );
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: (error as Error).message });
  }
};

export const verifyOtpHandler = async (req: Request, res: Response): Promise<void> => {
  const storeHash = getStoreHashParam(req);
  if (!storeHash) {
    res.status(400).json({ success: false, message: 'Missing store hash' });
    return;
  }

  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: 'Invalid payload', errors: parsed.error.issues });
    return;
  }

  const { identifier, otp, maskId, action } = parsed.data;

  try {
    if (action === 'login') {
      const result = await handleVerifyLoginOtp(
        storeHash,
        identifier,
        otp,
        maskId,
        getClientIp(req),
      );
      res.json({ success: true, data: result });
      return;
    }

    const registration = parsed.data.registration ?? {};
    const result = await handleVerifyRegistrationOtp(
      storeHash,
      identifier,
      otp,
      maskId,
      registration as RegistrationPayload,
      getClientIp(req),
    );
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: (error as Error).message });
  }
};

export const getCountriesHandler = async (req: Request, res: Response): Promise<void> => {
  const storeHash = getStoreHashParam(req);
  if (!storeHash) {
    res.status(400).json({ success: false, message: 'Missing store hash' });
    return;
  }

  const countries = await getCountries(storeHash);
  res.json({ success: true, data: countries });
};
