import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { extractApiErrorMessage, isAbortError } from '../services/http-client';
import { AuthUser, LoginRequest } from '../types/api';
import { useServices } from './services-context';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login(credentials: LoginRequest): Promise<AuthUser>;
  logout(): void;
  handleUnauthorized(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const { authApi, tokenStorage, registerUnauthorizedHandler } = useServices();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() =>
    tokenStorage.getToken() ? 'loading' : 'unauthenticated',
  );

  const clearSession = useCallback(() => {
    tokenStorage.clearToken();
    setUser(null);
    setStatus('unauthenticated');
  }, [tokenStorage]);

  useEffect(() => {
    if (!registerUnauthorizedHandler) {
      return undefined;
    }
    return registerUnauthorizedHandler(clearSession);
  }, [registerUnauthorizedHandler, clearSession]);

  useEffect(() => {
    const token = tokenStorage.getToken();
    if (!token) {
      setUser(null);
      setStatus('unauthenticated');
      return undefined;
    }

    const controller = new AbortController();
    setStatus('loading');

    authApi
      .getMe({ signal: controller.signal })
      .then((profile) => {
        if (controller.signal.aborted) {
          return;
        }
        setUser(profile);
        setStatus('authenticated');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return;
        }
        tokenStorage.clearToken();
        setUser(null);
        setStatus('unauthenticated');
      });

    return () => controller.abort();
  }, [authApi, tokenStorage]);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<AuthUser> => {
      try {
        const response = await authApi.login(credentials);
        tokenStorage.setToken(response.token);
        setUser(response.user);
        setStatus('authenticated');
        return response.user;
      } catch (error: unknown) {
        throw new Error(extractApiErrorMessage(error, 'Invalid username or password.'));
      }
    },
    [authApi, tokenStorage],
  );

  const isAuthenticated = user !== null;
  const isAdmin = user?.role === 'ADMIN';

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated,
      isAdmin,
      login,
      logout: clearSession,
      handleUnauthorized: clearSession,
    }),
    [user, status, isAuthenticated, isAdmin, login, clearSession],
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
