import knex, { Knex } from 'knex';
import { env } from './env';
import logger from './logger';

const baseConfig: Knex.Config = {
  client: 'sqlite3',
  connection: {
    filename: env.dbPath,
  },
  useNullAsDefault: true,
  migrations: {
    directory: `${process.cwd()}/database/migrations`,
  },
  pool: {
    afterCreate: (conn: any, cb: any) => {
      conn.run('PRAGMA foreign_keys = ON', cb);
    },
  },
};

logger.info({ database: env.dbPath }, '[database] initializing sqlite connection');

export const db: Knex = knex(baseConfig);

export default db;
