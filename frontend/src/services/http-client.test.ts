import axios, { AxiosAdapter, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createHttpClient,
  extractApiErrorMessage,
  isAbortError,
} from './http-client';
import { LocalStorageTokenStorage, TOKEN_STORAGE_KEY } from './token-storage';
import { createMemoryTokenStorage } from '../test/fakes';

describe('LocalStorageTokenStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('[happy path] stores, reads, and clears only the raw JWT string', () => {
    const storage = new LocalStorageTokenStorage();
    expect(storage.getToken()).toBeNull();

    storage.setToken('jwt-abc-123');
    expect(storage.getToken()).toBe('jwt-abc-123');
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-abc-123');
    expect(window.localStorage.length).toBe(1);

    storage.clearToken();
    expect(storage.getToken()).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });
});

describe('createHttpClient', () => {
  it('[happy path] attaches Authorization Bearer header when a token is stored', async () => {
    const tokenStorage = createMemoryTokenStorage('my-secret-jwt');
    let capturedAuthHeader: string | undefined;

    const adapter: AxiosAdapter = async (config) => {
      capturedAuthHeader = config.headers?.Authorization as string | undefined;
      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const client = createHttpClient({ baseURL: 'http://localhost:9000', tokenStorage });
    client.defaults.adapter = adapter;

    await client.get('/auth/me');
    expect(capturedAuthHeader).toBe('Bearer my-secret-jwt');
  });

  it('[edge case] omits Authorization header when no token is stored', async () => {
    const tokenStorage = createMemoryTokenStorage(null);
    let capturedAuthHeader: string | undefined;

    const adapter: AxiosAdapter = async (config) => {
      capturedAuthHeader = config.headers?.Authorization as string | undefined;
      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const client = createHttpClient({ baseURL: 'http://localhost:9000', tokenStorage });
    client.defaults.adapter = adapter;

    await client.get('/health');
    expect(capturedAuthHeader).toBeUndefined();
  });

  it('[unhappy path] clears token and invokes onUnauthorized on 401 from protected endpoints', async () => {
    const tokenStorage = createMemoryTokenStorage('expired-jwt');
    const onUnauthorized = vi.fn();

    const adapter: AxiosAdapter = async (config) => {
      throw new axios.AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        config,
        null,
        {
          data: { statusCode: 401, message: 'Unauthorized' },
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
        },
      );
    };

    const client = createHttpClient({
      baseURL: 'http://localhost:9000',
      tokenStorage,
      onUnauthorized,
    });
    client.defaults.adapter = adapter;

    await expect(client.get('/admin/transactions')).rejects.toThrow();
    expect(tokenStorage.getToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('[unhappy path] does not clear token or invoke onUnauthorized on 401 from POST /auth/login', async () => {
    const tokenStorage = createMemoryTokenStorage('existing-jwt');
    const onUnauthorized = vi.fn();

    const adapter: AxiosAdapter = async (config) => {
      throw new axios.AxiosError(
        'Invalid credentials',
        'ERR_BAD_REQUEST',
        config,
        null,
        {
          data: { statusCode: 401, message: 'Invalid credentials' },
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
        },
      );
    };

    const client = createHttpClient({
      baseURL: 'http://localhost:9000',
      tokenStorage,
      onUnauthorized,
    });
    client.defaults.adapter = adapter;

    await expect(
      client.post('/auth/login', { username: 'admin', password: 'wrong' }),
    ).rejects.toThrow();
    expect(tokenStorage.getToken()).toBe('existing-jwt');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe('isAbortError and extractApiErrorMessage', () => {
  it('[edge case] detects Axios cancel and DOM AbortError instances', () => {
    expect(isAbortError(new axios.CanceledError('aborted'))).toBe(true);
    expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true);
    expect(isAbortError({ code: 'ERR_CANCELED' })).toBe(true);
    expect(isAbortError(new Error('Network error'))).toBe(false);
  });

  it('[unhappy path] extracts single or array error messages from API responses', () => {
    const arrayErr = new axios.AxiosError(
      'Bad Request',
      'ERR_BAD_REQUEST',
      undefined,
      null,
      {
        data: { statusCode: 400, message: ['page must be >= 1', 'limit must be <= 100'] },
        status: 400,
        statusText: 'Bad Request',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
      },
    );
    expect(extractApiErrorMessage(arrayErr)).toBe('page must be >= 1, limit must be <= 100');
    expect(extractApiErrorMessage(new Error('Timeout'))).toBe('Timeout');
    expect(extractApiErrorMessage('unknown', 'Fallback')).toBe('Fallback');
  });
});
