import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { ApiError } from '../types/api';
import { TokenStorage } from './token-storage';

export const DEFAULT_API_BASE_URL = 'http://localhost:9000';

export interface HttpClientOptions {
  baseURL?: string;
  tokenStorage: TokenStorage;
  onUnauthorized?: () => void;
}

function isLoginEndpoint(url?: string): boolean {
  if (!url) {
    return false;
  }
  return /(?:^|\/)auth\/login(?:$|\?)/.test(url);
}

export function createHttpClient(options: HttpClientOptions): AxiosInstance {
  const client = axios.create({
    baseURL: options.baseURL ?? import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const token = options.tokenStorage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        if (!isLoginEndpoint(error.config?.url)) {
          options.tokenStorage.clearToken();
          options.onUnauthorized?.();
        }
      }
      return Promise.reject(error);
    },
  );

  return client;
}

export function isAbortError(error: unknown): boolean {
  if (axios.isCancel(error)) {
    return true;
  }
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { name?: string; code?: string };
    if (
      candidate.name === 'AbortError' ||
      candidate.name === 'CanceledError' ||
      candidate.code === 'ERR_CANCELED'
    ) {
      return true;
    }
  }
  return false;
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred. Please try again.',
): string {
  if (axios.isAxiosError<ApiError>(error)) {
    const data = error.response?.data;
    if (data?.message) {
      return Array.isArray(data.message) ? data.message.join(', ') : data.message;
    }
    if (error.response?.status === 401) {
      return 'Invalid credentials or expired session.';
    }
    if (error.response?.status === 403) {
      return 'You do not have permission to access this resource.';
    }
    if (error.message) {
      return error.message;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export type { AxiosError, AxiosInstance };
