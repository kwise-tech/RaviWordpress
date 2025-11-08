"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const databaseFile = process.env.DB_PATH ?? path_1.default.resolve(__dirname, 'storage', 'ravi_bigcommerce.sqlite');
const config = {
    development: {
        client: 'sqlite3',
        connection: {
            filename: databaseFile,
        },
        useNullAsDefault: true,
        migrations: {
            directory: path_1.default.resolve(__dirname, 'database', 'migrations'),
        },
        seeds: {
            directory: path_1.default.resolve(__dirname, 'database', 'seeds'),
        },
        pool: {
            afterCreate: (conn, cb) => {
                conn.run('PRAGMA foreign_keys = ON', cb);
            },
        },
    },
    production: {
        client: 'sqlite3',
        connection: {
            filename: databaseFile,
        },
        useNullAsDefault: true,
        migrations: {
            directory: path_1.default.resolve(__dirname, 'database', 'migrations'),
        },
        pool: {
            afterCreate: (conn, cb) => {
                conn.run('PRAGMA foreign_keys = ON', cb);
            },
        },
    },
    test: {
        client: 'sqlite3',
        connection: {
            filename: ':memory:',
        },
        useNullAsDefault: true,
        migrations: {
            directory: path_1.default.resolve(__dirname, 'database', 'migrations'),
        },
        pool: {
            afterCreate: (conn, cb) => {
                conn.run('PRAGMA foreign_keys = ON', cb);
            },
        },
    },
};
exports.default = config;
//# sourceMappingURL=knexfile.js.map