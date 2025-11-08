import crypto from 'crypto';
import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { env } from '../config/env';
import logger from '../config/logger';
import { StoreRecord } from '../types';

export interface SignedPayload {
  store_hash: string;
  user: {
    id: number;
    email: string;
    username: string;
  };
  timestamp: number;
  [key: string]: unknown;
}

export const verifySignedPayload = (signedPayload: string): SignedPayload => {
  const [encodedPayload, encodedSignature] = signedPayload.split('.');
  if (!encodedPayload || !encodedSignature) {
    throw new Error('Invalid signed payload received from BigCommerce');
  }

  const payloadBuffer = Buffer.from(encodedPayload, 'base64');
  const expectedSignature = crypto
    .createHmac('sha256', env.clientSecret)
    .update(encodedPayload)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/u, '');

  if (expectedSignature !== encodedSignature) {
    throw new Error('Signed payload verification failed');
  }

  const payload = JSON.parse(payloadBuffer.toString('utf8')) as SignedPayload;
  return payload;
};

export const buildBigCommerceClient = (store: StoreRecord): AxiosInstance => {
  const baseURL = `https://api.bigcommerce.com/stores/${store.storeHash}`;
  const instance = axios.create({
    baseURL,
    headers: {
      'X-Auth-Token': store.accessToken,
      'X-Auth-Client': env.clientId,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    timeout: 30000,
  });

  instance.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
      if (error.response) {
        logger.error(
          { status: error.response.status, data: error.response.data },
          '[bigcommerce] API call failed',
        );
      } else {
        logger.error({ message: error.message }, '[bigcommerce] network error');
      }
      return Promise.reject(error);
    },
  );

  return instance;
};

export const bigCommerceRequest = async <T>(
  client: AxiosInstance,
  config: AxiosRequestConfig,
): Promise<T> => {
  const response = await client.request<T>(config);
  return response.data;
};
