import axios from 'axios';
import { db } from '../config/database';
import { env } from '../config/env';
import logger from '../config/logger';
import { CountryRecord } from '../types';

const TABLE = 'country_cache';

const FALLBACK_COUNTRIES: CountryRecord[] = [
  { name: 'United States', countryCode: '+1', code: '1', phoneLength: 11 },
  { name: 'Canada', countryCode: '+1', code: '1', phoneLength: 11 },
  { name: 'United Kingdom', countryCode: '+44', code: '44', phoneLength: 13 },
  { name: 'Germany', countryCode: '+49', code: '49', phoneLength: 13 },
  { name: 'France', countryCode: '+33', code: '33', phoneLength: 12 },
  { name: 'Spain', countryCode: '+34', code: '34', phoneLength: 12 },
  { name: 'Italy', countryCode: '+39', code: '39', phoneLength: 12 },
  { name: 'Netherlands', countryCode: '+31', code: '31', phoneLength: 12 },
  { name: 'India', countryCode: '+91', code: '91', phoneLength: 12 },
  { name: 'Singapore', countryCode: '+65', code: '65', phoneLength: 11 },
  { name: 'Australia', countryCode: '+61', code: '61', phoneLength: 12 },
  { name: 'New Zealand', countryCode: '+64', code: '64', phoneLength: 11 },
  { name: 'Brazil', countryCode: '+55', code: '55', phoneLength: 13 },
  { name: 'South Africa', countryCode: '+27', code: '27', phoneLength: 12 },
  { name: 'United Arab Emirates', countryCode: '+971', code: '971', phoneLength: 12 },
];

const serializeCountries = (countries: CountryRecord[]): string =>
  JSON.stringify(countries ?? []);

const deserializeCountries = (payload: string): CountryRecord[] => {
  try {
    const parsed = JSON.parse(payload);
    if (Array.isArray(parsed)) {
      return parsed as CountryRecord[];
    }
    return FALLBACK_COUNTRIES;
  } catch (error) {
    logger.warn({ error }, '[countryService] failed to parse cached payload');
    return FALLBACK_COUNTRIES;
  }
};

export const clearCountryCache = async (storeHash: string): Promise<void> => {
  await db(TABLE).where({ store_hash: storeHash }).del();
};

const fetchCountriesFromAuthyo = async (): Promise<CountryRecord[] | null> => {
  try {
    const response = await axios.get(`${env.authyoBaseUrl}/user/getcountrylist`, {
      timeout: 15000,
    });
    if (Array.isArray(response.data)) {
      return response.data as CountryRecord[];
    }
    if (response.data?.data && Array.isArray(response.data.data)) {
      return response.data.data as CountryRecord[];
    }
    return null;
  } catch (error) {
    logger.warn({ error }, '[countryService] Authyo country list fetch failed');
    return null;
  }
};

export const getCountries = async (storeHash: string): Promise<CountryRecord[]> => {
  const now = new Date();
  const cacheRow = await db(TABLE).where({ store_hash: storeHash }).first();
  if (cacheRow) {
    const expiresAt = new Date(cacheRow.expires_at);
    if (expiresAt > now) {
      return deserializeCountries(cacheRow.payload);
    }
  }

  const countries = await fetchCountriesFromAuthyo();
  if (countries && countries.length > 0) {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    const payload = serializeCountries(countries);
    if (cacheRow) {
      await db(TABLE)
        .where({ store_hash: storeHash })
        .update({
          payload,
          expires_at: expiresAt.toISOString(),
          created_at: db.fn.now(),
        });
    } else {
      await db(TABLE).insert({
        store_hash: storeHash,
        payload,
        expires_at: expiresAt.toISOString(),
        created_at: db.fn.now(),
      });
    }
    return countries;
  }

  // Cache fallback for one hour so we retry soon
  const fallbackExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  const fallbackPayload = serializeCountries(FALLBACK_COUNTRIES);
  if (cacheRow) {
    await db(TABLE)
      .where({ store_hash: storeHash })
      .update({
        payload: fallbackPayload,
        expires_at: fallbackExpiresAt.toISOString(),
        created_at: db.fn.now(),
      });
  } else {
    await db(TABLE).insert({
      store_hash: storeHash,
      payload: fallbackPayload,
      expires_at: fallbackExpiresAt.toISOString(),
      created_at: db.fn.now(),
    });
  }

  return FALLBACK_COUNTRIES;
};
