import { createContext, ReactNode, useContext, useMemo } from 'react';
import { AdminApi, createAdminApi } from '../services/admin.api';
import { AuthApi, createAuthApi } from '../services/auth.api';
import { createHttpClient } from '../services/http-client';
import { createReportsApi, ReportsApi } from '../services/reports.api';
import { LocalStorageTokenStorage, TokenStorage } from '../services/token-storage';

export type UnauthorizedHandler = () => void;

export interface Services {
  tokenStorage: TokenStorage;
  authApi: AuthApi;
  reportsApi: ReportsApi;
  adminApi: AdminApi;
  registerUnauthorizedHandler?: (handler: UnauthorizedHandler) => () => void;
}

export function createDefaultServices(): Services {
  const tokenStorage = new LocalStorageTokenStorage();
  const unauthorizedHandlers = new Set<UnauthorizedHandler>();

  const client = createHttpClient({
    tokenStorage,
    onUnauthorized: () => {
      unauthorizedHandlers.forEach((handler) => handler());
    },
  });

  return {
    tokenStorage,
    authApi: createAuthApi(client),
    reportsApi: createReportsApi(client),
    adminApi: createAdminApi(client),
    registerUnauthorizedHandler: (handler: UnauthorizedHandler) => {
      unauthorizedHandlers.add(handler);
      return () => {
        unauthorizedHandlers.delete(handler);
      };
    },
  };
}

const ServicesContext = createContext<Services | null>(null);

export interface ServicesProviderProps {
  children: ReactNode;
  value?: Services;
}

export function ServicesProvider({ children, value }: ServicesProviderProps) {
  const services = useMemo(() => value ?? createDefaultServices(), [value]);
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) {
    throw new Error('useServices must be used inside ServicesProvider');
  }
  return services;
}
