import { db } from '../config/database';
import logger from '../config/logger';
import { StoreRecord, ScriptRegistrationRecord } from '../types';

const STORE_TABLE = 'stores';
const SCRIPT_TABLE = 'script_registrations';

const mapStoreRow = (row: any): StoreRecord => ({
  storeHash: row.store_hash,
  scope: row.scope,
  context: row.context,
  userId: row.user_id,
  accessToken: row.access_token,
  refreshToken: row.refresh_token,
  tokenExpiresAt: row.token_expires_at ? Number(row.token_expires_at) : null,
  storeDomain: row.store_domain,
  channelId: row.channel_id,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const getStore = async (storeHash: string): Promise<StoreRecord | null> => {
  const row = await db(STORE_TABLE).where({ store_hash: storeHash }).first();
  return row ? mapStoreRow(row) : null;
};

export const upsertStore = async (store: StoreRecord): Promise<void> => {
  const payload = {
    store_hash: store.storeHash,
    scope: store.scope,
    context: store.context,
    user_id: store.userId,
    access_token: store.accessToken,
    refresh_token: store.refreshToken,
    token_expires_at: store.tokenExpiresAt ?? null,
    store_domain: store.storeDomain ?? null,
    channel_id: store.channelId,
    updated_at: db.fn.now(),
  };

  const existing = await db(STORE_TABLE).where({ store_hash: store.storeHash }).first();

  if (existing) {
    await db(STORE_TABLE).where({ store_hash: store.storeHash }).update(payload);
  } else {
    await db(STORE_TABLE).insert({
      ...payload,
      created_at: db.fn.now(),
    });
  }
};

export const updateStoreTokens = async (
  storeHash: string,
  accessToken: string,
  refreshToken: string,
  expiresAt: number | null,
): Promise<void> => {
  await db(STORE_TABLE)
    .where({ store_hash: storeHash })
    .update({
      access_token: accessToken,
      refresh_token: refreshToken,
      token_expires_at: expiresAt,
      updated_at: db.fn.now(),
    });
};

export const updateStoreDomain = async (
  storeHash: string,
  storeDomain: string | null,
  channelId: number,
): Promise<void> => {
  await db(STORE_TABLE)
    .where({ store_hash: storeHash })
    .update({
      store_domain: storeDomain,
      channel_id: channelId,
      updated_at: db.fn.now(),
    });
};

export const deleteStore = async (storeHash: string): Promise<void> => {
  logger.info({ storeHash }, '[storeService] deleting store');
  await db(STORE_TABLE).where({ store_hash: storeHash }).del();
};

const mapScriptRow = (row: any): ScriptRegistrationRecord => ({
  storeHash: row.store_hash,
  scriptId: row.script_id,
  version: row.version,
  lastSyncedAt: row.last_synced_at,
});

export const getScriptRegistration = async (
  storeHash: string,
): Promise<ScriptRegistrationRecord | null> => {
  const row = await db(SCRIPT_TABLE).where({ store_hash: storeHash }).first();
  return row ? mapScriptRow(row) : null;
};

export const saveScriptRegistration = async (
  record: ScriptRegistrationRecord,
): Promise<void> => {
  const payload = {
    store_hash: record.storeHash,
    script_id: record.scriptId,
    version: record.version,
    last_synced_at: record.lastSyncedAt,
  };
  const existing = await db(SCRIPT_TABLE).where({ store_hash: record.storeHash }).first();
  if (existing) {
    await db(SCRIPT_TABLE).where({ store_hash: record.storeHash }).update(payload);
  } else {
    await db(SCRIPT_TABLE).insert(payload);
  }
};

export const deleteScriptRegistration = async (storeHash: string): Promise<void> => {
  await db(SCRIPT_TABLE).where({ store_hash: storeHash }).del();
};
