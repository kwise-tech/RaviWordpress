## Architecture Overview

This document captures how the existing WooCommerce plugin (“Authyo OTP Authentication for WooCommerce”) maps to the new BigCommerce application (`ravi_bigcommerce`). It highlights feature parity requirements, platform-specific adaptations, and the technical design for the BigCommerce implementation.

---

### Core Objectives

- Replicate all customer-facing workflows (OTP-enabled login and registration, fallback delivery, country management) in a BigCommerce-compliant app.
- Provide merchant tooling for configuration, usage insight, and documentation analogous to the WooCommerce admin experience.
- Align with official BigCommerce app development guidelines: OAuth installation, scoped API usage, secure storage, storefront script injections, and admin UI integration via the `load` endpoint.

---

## Feature Parity Matrix

| WooCommerce Capability | BigCommerce Adaptation | Notes |
| --- | --- | --- |
| OTP-enforced customer login | Storefront script injects OTP flow, backend issues BigCommerce login tokens after Authyo verification | Uses `POST /v3/customers/tokens` to generate login token; redirects shoppers to `/login/token/{token}` |
| OTP-enforced registration | Custom registration modal/script captures shopper details, verifies OTP, then creates customer via BC API | Supports email or mobile-first registrations; stores phone and optional generated username |
| OTP delivery methods (Email, WhatsApp, SMS, Voice) | Same Authyo integration; settings drive method priority & fallback behaviour | Node service mirrors PHP SDK heuristics (method selection, retry, bypass) |
| OTP fallback resend options | Storefront JS exposes resend options, backend reissues Authyo OTP with method override | Requires `authyoOtpAuth_fallback_enabled` equivalent per store |
| OTP length & expiry controls | Persisted per store; enforced server-side and surfaced to storefront client bundle |
| Authyo credentials (App ID, Client ID, Client Secret) | Merchant-configurable through admin UI; stored encrypted in database |
| OTP bypass (testing) lists | Persisted per store; Node service short-circuits Authyo calls when matches |
| Logs viewer with bulk delete | Admin UI lists entries from SQLite `otp_logs` table; deletion supported via API |
| Country code cache + manual clear | Cached locally (SQLite) keyed by store; manual clear endpoint re-fetches from Authyo |
| Documentation tab | Admin UI renders documentation page leveraging existing copy |
| Shortcodes (`[authyo_otp_login]`, `[authyo_otp_register]`) | Recreated as storefront widgets delivered via injected script; UI parity maintained with existing CSS/JS |

---

## BigCommerce App Architecture

```
ravi_bigcommerce/
  ├─ src/
  │   ├─ app.ts               # Express bootstrap & middleware
  │   ├─ server.ts            # HTTP server entry point
  │   ├─ routes/
  │   │   ├─ auth.ts          # OAuth install/load/uninstall handlers
  │   │   ├─ admin.ts         # Admin UI pages + settings APIs
  │   │   └─ storefront.ts    # OTP + country AJAX APIs for injected script
  │   ├─ controllers/         # Thin controllers delegating to services
  │   ├─ services/            # Business logic (Authyo, BigCommerce, settings, logging)
  │   ├─ middleware/          # Auth, signed payload validation, tenant resolution
  │   ├─ views/               # Admin UI templates (Nunjucks)
  │   └─ utils/               # Shared helpers (validators, formatting)
  ├─ public/
  │   ├─ admin/               # Static assets for admin (CSS/JS)
  │   └─ storefront/          # OTP client bundle, CSS, media
  ├─ database/
  │   ├─ knexfile.ts          # Knex configuration (SQLite)
  │   ├─ migrations/          # Schema definitions
  │   └─ seeds/               # Defaults (optional)
  ├─ config/
  │   └─ config.json          # BigCommerce app registration manifest
  ├─ docs/
  │   └─ architecture.md
  ├─ .env.example             # Environment variables template
  └─ package.json
```

### Runtime Stack

- **Node.js + TypeScript + Express** for application server.
- **Knex + SQLite** for multi-tenant persistence (stores, settings, logs, cached country list, script IDs).
- **Nunjucks** templates for lightweight admin UI; minimal client JS for interactivity.
- **Vite** (or ESBuild) to bundle storefront script copying styles from WooCommerce assets.
- **Axios** for Authyo & BigCommerce API interactions.

---

## Data Model

### Tables

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `stores` | Stores OAuth credentials & metadata per shop | `store_hash (PK)`, `context`, `scope`, `access_token`, `refresh_token`, `expires_at`, `store_domain`, `channel_id` |
| `settings` | Merchant-configurable plugin options per store | Flags for login/register enablement, delivery methods, fallback, priority, OTP length/expiry, bypass lists, Authyo credentials |
| `otp_logs` | Mirrors WP log table for auditing OTP events | `id`, `store_hash`, `identifier`, `status`, `method`, `ip_address`, `created_at`, `user_id` |
| `country_cache` | Cached Authyo country list | `store_hash`, `payload`, `expires_at` |
| `script_registrations` | Track injected script entry (for update/delete) | `store_hash`, `script_id`, `last_synced_at` |

Migrations enforce per-store isolation and cascade deletes on uninstall.

---

## OAuth & Admin Flow

1. **Install (`/auth`)**  
   - Exchange `code` for tokens via `https://login.bigcommerce.com/oauth2/token`.  
   - Persist tokens + metadata.  
   - Seed default settings + register storefront script via `POST /v3/content/scripts`.

2. **Load (`/load`)**  
   - Validate signed payload using BigCommerce `client_secret`.  
   - Render admin dashboard with settings form, logs table, docs tab.  
   - Admin operations (save settings, purge logs, clear cache) call JSON APIs secured with JWT session derived from signed payload.

3. **Uninstall (`/uninstall`)**  
   - Verify signed payload, delete store records, revoke script injection.

---

## Storefront Integration

- Script served at `/storefront/otp-client.js?store_hash={hash}`.  
- Injected on login (`/login.php`), registration (`/register.php`), account pages via BigCommerce Script API with scope `storefront`.
- Client responsibilities:
  - Render Authyo-styled login/registration widgets (reusing CSS assets).
  - Manage OTP request/verification flows (send, verify, fallback, countdown timers).
  - On success:
    - **Login:** call backend `/api/{store}/otp/verify` to get BigCommerce login token; redirect to `/login/token/{token}`.
    - **Registration:** call backend `/api/{store}/customers` to create account, then same login redirect.
  - Display method availability, fallback buttons, spinner states replicating Woo UI.

---

## Services

### AuthyoService

Port of PHP SDK logic:
- Determines delivery method (priority, fallback).
- Manages OTP send/retry, fallback cycle, method mapping (voice ⇄ voicecall).
- Handles bypass lists, OTP length/expiry, and caching of country lists (via `CountryService`).

### BigCommerceService

- Wraps REST calls with automatic token refresh.
- Exposes:
  - `getCustomerByEmail`, `getCustomerByPhone` (via Search API).
  - `createCustomer`.
  - `generateLoginToken`.
  - `registerScript`, `deleteScript`.
  - `getStoreInformation` (to derive domain default + channel).

### SettingsService

- CRUD around `settings` table, JSON schema validation, encryption of secret fields (Authyo client secret).

### OTPLogService

- Records OTP activity (sent, verified, fallback, failures).
- Administratively fetches, paginates, and deletes entries.

### CountryService

- Retrieves cached countries or queries Authyo API; exposes manual clear endpoint.

---

## Security & Compliance

- `.env` values for app credentials; never persisted to repo.
- Authyo credentials encrypted at rest (AES-256 using app-level secret).
- CORS restricted per store domain; rate limiting on OTP endpoints (matching WP implementation).
- Signed payload validation for admin routes; JWT session expires after 15 minutes idle.
- All outgoing requests use HTTPS with certificate verification.

---

## Outstanding Tasks (Implementation Plan)

1. Scaffold Node/Express TypeScript project & configure Knex/SQLite.
2. Implement OAuth handlers + persistence & script registration.
3. Port Authyo service logic from PHP to TypeScript (send/verify/fallback/country cache).
4. Build admin UI (settings, logs, docs) with matching functionality.
5. Implement storefront API endpoints & login/registration flows.
6. Bundle storefront JS/CSS replicating WooCommerce user experience.
7. Provide README with installation, environment, deployment, and testing instructions.
8. Add automated linting + formatting (ESLint/Prettier) and minimal tests (Jest).

This blueprint guides the development of the `ravi_bigcommerce` repository to ensure parity with the WooCommerce reference while embracing BigCommerce platform conventions.

