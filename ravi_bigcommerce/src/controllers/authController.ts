import { Request, Response } from 'express';
import { APP_VERSION, STORE_SCRIPT_PATH } from '../config/constants';
import { env } from '../config/env';
import logger from '../config/logger';
import {
  exchangeCodeForTokens,
  fetchStoreInformation,
  registerStorefrontScript,
  deleteStorefrontScript,
  withBigCommerceStore,
} from '../services/bigCommerceService';
import {
  upsertStore,
  getStore,
  deleteStore,
  saveScriptRegistration,
  getScriptRegistration,
  deleteScriptRegistration,
} from '../services/storeService';
import { ensureDefaultSettings, getSettings } from '../services/settingsService';
import { extractStoreHash } from '../utils/store';
import { verifySignedPayload } from '../utils/bigcommerce';
import { createAdminSession } from '../middleware/adminSession';

export const handleAuth = async (req: Request, res: Response): Promise<void> => {
  const { code, scope, context } = req.query;
  if (!code || !scope || !context) {
    res.status(400).send('Missing OAuth parameters');
    return;
  }

  try {
    const tokenResponse = await exchangeCodeForTokens(
      String(code),
      String(scope),
      String(context),
    );

    const storeHash = extractStoreHash(tokenResponse.context);

    await upsertStore({
      storeHash,
      scope: tokenResponse.scope,
      context: tokenResponse.context,
      userId: String(tokenResponse.user.id),
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      tokenExpiresAt: tokenResponse.expires_at ?? null,
      storeDomain: null,
      channelId: env.defaultChannelId,
    });

    await ensureDefaultSettings(storeHash);

    await withBigCommerceStore(storeHash, async (store) => {
      await fetchStoreInformation(store);

      const scriptUrl = `${env.appUrl}${STORE_SCRIPT_PATH}?store=${storeHash}&v=${APP_VERSION}`;
      try {
        const existing = await getScriptRegistration(storeHash);
        if (existing) {
          await deleteStorefrontScript(store, existing.scriptId);
        }
      } catch (error) {
        logger.warn({ error }, '[authController] failed to remove existing script registration');
      }
      const scriptId = await registerStorefrontScript(store, scriptUrl, APP_VERSION);
      await saveScriptRegistration({
        storeHash,
        scriptId,
        version: APP_VERSION,
        lastSyncedAt: new Date().toISOString(),
      });
    });

    const successUrl = `https://login.bigcommerce.com/app/${env.clientId}/install/succeeded`;
    res.redirect(successUrl);
  } catch (error) {
    logger.error({ error }, '[authController] OAuth installation failed');
    const failUrl = `https://login.bigcommerce.com/app/${env.clientId}/install/failed`;
    res.redirect(failUrl);
  }
};

export const handleLoad = async (req: Request, res: Response): Promise<void> => {
  const signedPayload = req.query.signed_payload || req.body?.signed_payload;
  if (!signedPayload) {
    res.status(400).send('Missing signed payload');
    return;
  }

  try {
    const payload = verifySignedPayload(String(signedPayload));
    const storeHash = payload.store_hash;

    await ensureDefaultSettings(storeHash);
    const settings = await getSettings(storeHash);

    createAdminSession(res, {
      storeHash,
      userId: payload.user.id,
      userEmail: payload.user.email,
    });

    res.render('dashboard.njk', {
      storeHash,
      settings,
      user: payload.user,
      appVersion: APP_VERSION,
    });
  } catch (error) {
    logger.error({ error }, '[authController] failed to verify signed payload');
    res.status(401).send('Unauthorized');
  }
};

export const handleUninstall = async (req: Request, res: Response): Promise<void> => {
  const signedPayload = req.body?.signed_payload || req.query.signed_payload;
  if (!signedPayload) {
    res.status(400).send('Missing signed payload');
    return;
  }

  try {
    const payload = verifySignedPayload(String(signedPayload));
    const storeHash = payload.store_hash;

    const store = await getStore(storeHash);
    if (store) {
      try {
        const registration = await getScriptRegistration(storeHash);
        if (registration) {
          await withBigCommerceStore(storeHash, async (bcStore) => {
            await deleteStorefrontScript(bcStore, registration.scriptId);
          });
          await deleteScriptRegistration(storeHash);
        }
      } catch (error) {
        logger.warn({ error }, '[authController] failed to remove script during uninstall');
      }
    }

    await deleteStore(storeHash);
    res.status(204).send();
  } catch (error) {
    logger.error({ error }, '[authController] uninstall failed');
    res.status(400).send('Failed to uninstall');
  }
};
