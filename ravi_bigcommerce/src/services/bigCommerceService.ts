import axios from 'axios';
import { env } from '../config/env';
import logger from '../config/logger';
import {
  StoreRecord,
  RegistrationPayload,
  DeliveryMethod,
} from '../types';
import { getStore, updateStoreTokens, updateStoreDomain } from './storeService';
import { buildBigCommerceClient, bigCommerceRequest } from '../utils/bigcommerce';

interface TokenResponse {
  access_token: string;
  scope: string;
  user: {
    id: number;
    username: string;
    email: string;
  };
  context: string;
  refresh_token: string;
  expires_at?: number;
}

interface ScriptRegistrationBody {
  name: string;
  description: string;
  html: string;
  auto_uninstall: boolean;
  load_method: 'head' | 'default' | 'footer';
  location: 'head' | 'footer';
  visibility: 'all_pages' | 'storefront';
  kind: 'script_tag';
  consent_category: 'functional' | 'analytics' | 'marketing';
  enabled: boolean;
}

const OAUTH_TOKEN_ENDPOINT = 'https://login.bigcommerce.com/oauth2/token';

export const exchangeCodeForTokens = async (
  code: string,
  scope: string,
  context: string,
): Promise<TokenResponse> => {
  const response = await axios.post<TokenResponse>(OAUTH_TOKEN_ENDPOINT, {
    client_id: env.clientId,
    client_secret: env.clientSecret,
    redirect_uri: `${env.appUrl}/auth`,
    grant_type: 'authorization_code',
    code,
    scope,
    context,
  });
  return response.data;
};

export const refreshAccessToken = async (store: StoreRecord): Promise<TokenResponse> => {
  const response = await axios.post<TokenResponse>(OAUTH_TOKEN_ENDPOINT, {
    client_id: env.clientId,
    client_secret: env.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: store.refreshToken,
  });

  await updateStoreTokens(
    store.storeHash,
    response.data.access_token,
    response.data.refresh_token,
    response.data.expires_at ?? null,
  );

  return response.data;
};

export const withBigCommerceStore = async <T>(
  storeHash: string,
  executor: (store: StoreRecord) => Promise<T>,
): Promise<T> => {
  let store = await getStore(storeHash);
  if (!store) {
    throw new Error(`Store ${storeHash} not found`);
  }

  const now = Math.floor(Date.now() / 1000);
  const needsRefresh =
    store.tokenExpiresAt !== null && store.tokenExpiresAt - 60 /* buffer */ <= now;

  if (needsRefresh) {
    logger.info({ storeHash }, '[bigCommerceService] refreshing access token');
    const refreshed = await refreshAccessToken(store);
    store = {
      ...store,
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      tokenExpiresAt: refreshed.expires_at ?? null,
    };
  }

  return executor(store);
};

export const fetchStoreInformation = async (store: StoreRecord): Promise<void> => {
  const client = buildBigCommerceClient(store);
  const data = await bigCommerceRequest<any>(client, {
    method: 'GET',
    url: '/v2/store',
  });

  const domain = data?.domain ?? null;
  const channelId = data?.channel_id ?? env.defaultChannelId;

  await updateStoreDomain(store.storeHash, domain, channelId ?? env.defaultChannelId);
};

export const registerStorefrontScript = async (
  store: StoreRecord,
  scriptUrl: string,
  version: string,
): Promise<number> => {
  const body: ScriptRegistrationBody = {
    name: 'Authyo OTP Authentication',
    description: 'Injects Authyo OTP login and registration UI',
    html: `<script src="${scriptUrl}" data-authyo-version="${version}" defer></script>`,
    auto_uninstall: true,
    load_method: 'default',
    location: 'head',
    visibility: 'storefront',
    kind: 'script_tag',
    consent_category: 'functional',
    enabled: true,
  };

  const client = buildBigCommerceClient(store);
  const response = await bigCommerceRequest<{ data: { id: number } }>(client, {
    method: 'POST',
    url: '/v3/content/scripts',
    data: body,
  });

  return response.data.id;
};

export const deleteStorefrontScript = async (store: StoreRecord, scriptId: number): Promise<void> => {
  const client = buildBigCommerceClient(store);
  await bigCommerceRequest(client, {
    method: 'DELETE',
    url: `/v3/content/scripts/${scriptId}`,
  });
};

export const getCustomerByEmail = async (
  store: StoreRecord,
  email: string,
): Promise<any | null> => {
  const client = buildBigCommerceClient(store);
  const response = await bigCommerceRequest<{ data: any[] }>(client, {
    method: 'GET',
    url: '/v3/customers',
    params: {
      'email:in': email,
      limit: 1,
    },
  });
  return response.data?.[0] ?? null;
};

export const getCustomerByPhone = async (
  store: StoreRecord,
  phone: string,
): Promise<any | null> => {
  const client = buildBigCommerceClient(store);
  const response = await bigCommerceRequest<{ data: any[] }>(client, {
    method: 'POST',
    url: '/v3/customers/queries',
    data: {
      query: {
        and: [
          {
            field: 'phone',
            operator: 'equals',
            value: phone,
          },
        ],
      },
      limit: 1,
    },
  });
  return response.data?.[0] ?? null;
};

export const createCustomer = async (
  store: StoreRecord,
  payload: RegistrationPayload,
): Promise<any> => {
  const client = buildBigCommerceClient(store);
  const body = {
    email: payload.email ?? `${payload.phone}@authyoregister.local`,
    first_name: payload.firstName ?? '',
    last_name: payload.lastName ?? '',
    phone: payload.phone ?? '',
    accepts_marketing: Boolean(payload.acceptsMarketing),
    authentication: {
      new_password: payload.password ?? `Authyo!${Math.random().toString(36).slice(-8)}`,
      force_password_reset: false,
    },
  };

  const response = await bigCommerceRequest<{ data: any[] }>(client, {
    method: 'POST',
    url: '/v3/customers',
    data: [body],
  });

  if (!response.data?.[0]) {
    throw new Error('Failed to create customer');
  }

  return response.data[0];
};

export const generateLoginToken = async (
  store: StoreRecord,
  customerId: number,
): Promise<string> => {
  const client = buildBigCommerceClient(store);
  const response = await bigCommerceRequest<{ data: { token: string } }>(client, {
    method: 'POST',
    url: '/v3/customers/tokens',
    data: {
      customer_id: customerId,
      channel_id: store.channelId ?? env.defaultChannelId,
    },
  });

  return response.data.token;
};

export const buildLoginRedirectUrl = (store: StoreRecord, token: string): string => {
  const domain = store.storeDomain ?? `${store.storeHash}.mybigcommerce.com`;
  return `https://${domain}/login/token/${token}`;
};

export const normalizeDeliveryMethod = (method: string | undefined): DeliveryMethod => {
  if (!method) {
    return 'sms';
  }
  const lower = method.toLowerCase();
  if (lower === 'voicecall' || lower === 'voice') {
    return 'voice';
  }
  if (lower === 'whatsapp') {
    return 'whatsapp';
  }
  if (lower === 'email') {
    return 'email';
  }
  return 'sms';
};
