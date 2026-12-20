import { vi } from 'vitest';
import { Services, UnauthorizedHandler } from '../context/services-context';
import { AdminApi } from '../services/admin.api';
import { AuthApi } from '../services/auth.api';
import { ReportsApi } from '../services/reports.api';
import { TokenStorage } from '../services/token-storage';
import {
  AdminAnalyticsSummary,
  AdminTransactionsResponse,
  AuthUser,
  TopUser,
} from '../types/api';

export const ADMIN_USER: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  username: 'admin',
  role: 'ADMIN',
};

export const REGULAR_USER: AuthUser = {
  id: '22222222-2222-4222-8222-222222222222',
  username: 'alice',
  role: 'USER',
};

export const SAMPLE_SUMMARY: AdminAnalyticsSummary = {
  totals: {
    users: 12,
    transactions: 25,
    topupVolume: 5000,
    transferVolume: 1800,
  },
  dailyVolume: [
    { date: '2026-12-18', topupVolume: 2000, transferVolume: 500, count: 8 },
    { date: '2026-12-19', topupVolume: 3000, transferVolume: 1300, count: 17 },
  ],
  typeBreakdown: [
    { type: 'TOPUP', count: 10, volume: 5000 },
    { type: 'TRANSFER', count: 15, volume: 1800 },
  ],
};

export const SAMPLE_TOP_USERS: TopUser[] = [
  { username: 'alice', transacted_value: 1200 },
  { username: 'bob', transacted_value: 600 },
];

export const SAMPLE_TRANSACTIONS: AdminTransactionsResponse = {
  data: [
    {
      id: 'tx-1001',
      type: 'TRANSFER',
      amount: 250.5,
      fromUsername: 'alice',
      toUsername: 'bob',
      createdAt: '2026-12-19T10:30:00.000Z',
    },
    {
      id: 'tx-1002',
      type: 'TOPUP',
      amount: 1000,
      fromUsername: null,
      toUsername: 'alice',
      createdAt: '2026-12-19T09:00:00.000Z',
    },
  ],
  meta: {
    page: 1,
    limit: 10,
    total: 25,
    totalPages: 3,
  },
};

export function createMemoryTokenStorage(initialToken: string | null = null): TokenStorage {
  let token: string | null = initialToken;
  return {
    getToken: () => token,
    setToken: (next: string) => {
      token = next;
    },
    clearToken: () => {
      token = null;
    },
  };
}

export interface FakeServicesBundle {
  services: Services;
  triggerUnauthorized: () => void;
}

export function createFakeServices(overrides?: {
  initialToken?: string | null;
  authApi?: Partial<AuthApi>;
  reportsApi?: Partial<ReportsApi>;
  adminApi?: Partial<AdminApi>;
}): FakeServicesBundle {
  const tokenStorage = createMemoryTokenStorage(overrides?.initialToken ?? null);
  const handlers = new Set<UnauthorizedHandler>();

  const authApi: AuthApi = {
    login: vi.fn(async () => ({ token: 'fake-jwt-token', user: ADMIN_USER })),
    getMe: vi.fn(async () => ADMIN_USER),
    ...overrides?.authApi,
  };

  const reportsApi: ReportsApi = {
    getTopUsers: vi.fn(async () => SAMPLE_TOP_USERS),
    ...overrides?.reportsApi,
  };

  const adminApi: AdminApi = {
    listTransactions: vi.fn(async () => SAMPLE_TRANSACTIONS),
    getAnalyticsSummary: vi.fn(async () => SAMPLE_SUMMARY),
    ...overrides?.adminApi,
  };

  return {
    services: {
      tokenStorage,
      authApi,
      reportsApi,
      adminApi,
      registerUnauthorizedHandler: (handler: UnauthorizedHandler) => {
        handlers.add(handler);
        return () => {
          handlers.delete(handler);
        };
      },
    },
    triggerUnauthorized: () => {
      tokenStorage.clearToken();
      handlers.forEach((handler) => handler());
    },
  };
}
