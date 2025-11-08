# Authyo OTP Authentication for BigCommerce

`ravi_bigcommerce` rebuilds the Authyo WooCommerce plugin as a fully fledged BigCommerce app. It injects passwordless OTP login and registration into the storefront while providing a BigCommerce-native admin dashboard for configuration, logs, and documentation.

## Features

- **OTP-enforced login & registration** – Customers authenticate with one-time passwords delivered via Email, SMS, WhatsApp, or Voice.
- **Fallback delivery & resend** – Automatically surface alternative channels when the preferred method fails.
- **Customer auto-login** – Verified shoppers receive a BigCommerce login token for seamless redirects.
- **Admin dashboard** – Manage Authyo credentials, delivery channels, OTP length/expiry, testing bypass, and country cache directly inside BigCommerce.
- **Audit trails** – Dedicated OTP log viewer with pagination, filtering, and bulk deletion.
- **Country management** – Cached Authyo country list with manual refresh for new dialing codes.

## Project Structure

```
ravi_bigcommerce/
  ├─ src/
  │   ├─ app.ts                  Express configuration & middleware
  │   ├─ server.ts               HTTP entrypoint
  │   ├─ config/                 Environment, logger, constants, DB
  │   ├─ controllers/            Route handlers (OAuth, admin, storefront)
  │   ├─ middleware/             Admin session (JWT cookie)
  │   ├─ routes/                 Auth, admin API, storefront API
  │   ├─ services/               Authyo integration, BigCommerce API, settings, logs
  │   ├─ public/storefront/      TypeScript source for storefront bundle
  │   └─ views/                  Nunjucks templates for admin UI
  ├─ public/                     Compiled/static assets (CSS, JS, images)
  ├─ database/migrations/        Knex migrations (SQLite)
  ├─ config/config.json          BigCommerce app manifest
  ├─ scripts/build-storefront.js Bundle storefront widget via esbuild
  └─ storage/                    SQLite database location (created at runtime)
```

## Prerequisites

- Node.js 18+
- npm 8+
- SQLite3
- Authyo account with App ID, Client ID, Client Secret
- BigCommerce developer account & store sandbox

## Environment Variables

Copy `.env.example` to `.env` and update:

```
NODE_ENV=development
PORT=3001
APP_URL=https://<your-ngrok-or-app-domain>
CLIENT_ID=<bigcommerce-client-id>
CLIENT_SECRET=<bigcommerce-client-secret>
APP_SECRET=<strong-random-string>
SESSION_SECRET=<random-string>
DB_PATH=./storage/ravi_bigcommerce.sqlite
LOG_LEVEL=info
AUTHYO_BASE_URL=https://app.authyo.io/api/v1
DEFAULT_CHANNEL_ID=1
ALLOW_ORIGINS=https://<storefront-domain>,https://<staging-domain>
```

- `APP_SECRET` is used to encrypt Authyo credentials.
- `SESSION_SECRET` secures admin JWT cookies; defaulting to `APP_SECRET` if omitted.
- `ALLOW_ORIGINS` controls which storefront domains may call the OTP API. Provide a comma-separated list.

## Installation & Setup

```bash
# Install dependencies
npm install

# Generate TypeScript build & storefront bundle
npm run build
npm run bundle:storefront

# Apply database migrations
npx knex migrate:latest --knexfile knexfile.ts
```

- The migration creates `stores`, `settings`, `otp_logs`, `country_cache`, and `script_registrations`.
- The storefront bundle is output to `public/storefront/bundle.js`.

## Development Workflow

```bash
# Start API server with ts-node-dev
npm run dev

# In a separate shell, watch & rebuild storefront bundle (optional)
npm run bundle:storefront -- --watch
```

Expose the app via HTTPS (e.g., using ngrok) and set the tunnel URL in `APP_URL`. BigCommerce requires HTTPS for OAuth callbacks.

## BigCommerce App Configuration

1. Create a new BigCommerce app in the developer portal.
2. Use `config/config.json` as the base manifest (update URLs with your deployment).
3. Scopes required:
   - `store_v2_content_scripts` (inject storefront script)
   - `store_v2_customers`
   - `store_v2_customers_login`
   - `store_v2_information`
4. Set OAuth callback to `${APP_URL}/auth`.
5. Set Load URL to `${APP_URL}/load`.
6. Set Uninstall URL to `${APP_URL}/uninstall`.

## Deploying

1. Build the project: `npm run build` and `npm run bundle:storefront`.
2. Run migrations on the target environment.
3. Start the server with `npm run start` (uses compiled `dist/` files).
4. Register or update your app in BigCommerce with the production `APP_URL`.

For blue/green deployments ensure the SQLite database is persisted (e.g., via mounted volume or managed DB).

## Admin Experience

Navigate to **Apps → Authyo OTP Authentication** within BigCommerce. The dashboard provides:

- **Settings** – Toggle OTP enforcement, enable delivery channels, configure priority method, set OTP length/expiry, bypass list, and Authyo credentials.
- **OTP Logs** – Paginated table showing OTP events with bulk delete and refresh controls.
- **Documentation** – Embedded quick-start guide mirroring the WooCommerce content.
- **Clear Country Cache** – Forces Authyo country list refresh (use after adding new regions).

Settings save via `/api/admin/settings` (JWT-secured). OTP logs are fetched from the SQLite database with pagination and can be purged selectively or entirely.

## Storefront Experience

- The storefront script injects a combined Login/Register widget styled with the inherited Authyo CSS.
- Shoppers request OTP by entering email or phone. Authyo handles delivery using configured methods.
- Fallback buttons appear after 30 seconds, offering alternative channels (SMS/WhatsApp/Voice).
- On successful verification the backend generates a BigCommerce login token and redirects the shopper to `/login/token/{token}`.
- Registration payloads include first name, last name, and password (optional). Customers created via the API receive the provided password; if omitted a secure random password is generated.

## Testing

- Use the Testing section under Settings to whitelist emails/phones for OTP bypass (ideal for QA).
- Jest is configured for future unit tests (`npm run test`), but no default suites are included yet.
- To test storefront without BigCommerce, call the `/api/storefront/{storeHash}` endpoints manually. Ensure you seed `stores` and `settings` tables to mimic installation.

## Security Notes

- Authyo client secret is encrypted at rest using AES-256-GCM.
- Admin APIs require a signed BigCommerce payload and issue short-lived JWT cookies.
- OTP endpoints include a 5 attempts / 10 minute rate limiter keyed by identifier and IP.
- Always serve over HTTPS; BigCommerce rejects non-secure callbacks.

## Data Persistence

- SQLite database path is configurable via `DB_PATH`. Default location: `storage/ravi_bigcommerce.sqlite`.
- OTP logs and settings are scoped per store via `store_hash`.
- Uninstall webhook removes store records and attempts to delete the storefront script via BigCommerce API.

## Troubleshooting

| Issue | Resolution |
| --- | --- |
| OAuth installation fails | Verify `APP_URL` (must match ngrok/production URL) and ensure the app’s BigCommerce callback points to `/auth`. |
| Storefront widget not visible | Confirm script registration via BigCommerce admin (Scripts Manager) and check browser console for `Missing store hash` warnings. |
| OTP not delivered | Ensure Authyo credentials are correct and delivery channels are enabled both in Authyo and the app settings. Use logs to confirm send attempts. |
| Customers not redirected after verification | Check BigCommerce scopes include `store_v2_customers_login` and that channel ID is valid. |

## License

MIT © Authyo
