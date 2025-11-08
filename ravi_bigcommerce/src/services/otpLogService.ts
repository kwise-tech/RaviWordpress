import { db } from '../config/database';
import { OtpLogEntry } from '../types';

const LOG_TABLE = 'otp_logs';

const mapLogRow = (row: any): OtpLogEntry => ({
  id: row.id,
  storeHash: row.store_hash,
  identifier: row.identifier,
  status: row.status,
  method: row.method,
  ipAddress: row.ip_address,
  userId: row.user_id,
  createdAt: row.created_at,
  metadata: row.metadata ? JSON.parse(row.metadata) : null,
});

export const logOtpEvent = async (entry: OtpLogEntry): Promise<void> => {
  await db(LOG_TABLE).insert({
    store_hash: entry.storeHash,
    identifier: entry.identifier,
    status: entry.status,
    method: entry.method,
    ip_address: entry.ipAddress,
    user_id: entry.userId ?? null,
    metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
    created_at: db.fn.now(),
  });
};

export const listLogs = async (
  storeHash: string,
  { page = 1, perPage = 20 }: { page?: number; perPage?: number } = {},
): Promise<{ logs: OtpLogEntry[]; total: number }> => {
  const offset = (page - 1) * perPage;
  const rows = await db(LOG_TABLE)
    .where({ store_hash: storeHash })
    .orderBy('created_at', 'desc')
    .offset(offset)
    .limit(perPage);
  const countRow = await db(LOG_TABLE).where({ store_hash: storeHash }).count<{ count: number | string }>({ count: '*' }).first();
  return {
    logs: rows.map(mapLogRow),
    total: Number(countRow?.count ?? 0),
  };
};

export const deleteLogs = async (storeHash: string, ids: number[] | 'all'): Promise<number> => {
  if (ids === 'all') {
    const deleted = await db(LOG_TABLE).where({ store_hash: storeHash }).del();
    return deleted;
  }
  if (!ids.length) {
    return 0;
  }
  return db(LOG_TABLE).where({ store_hash: storeHash }).whereIn('id', ids).del();
};
