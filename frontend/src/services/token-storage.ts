export const TOKEN_STORAGE_KEY = 'insignia_wallet_jwt';

export interface TokenStorage {
  getToken(): string | null;
  setToken(token: string): void;
  clearToken(): void;
}

/**
 * Stores only the raw JWT string in localStorage under one fixed key.
 * User profile data is kept exclusively in AuthContext memory.
 */
export class LocalStorageTokenStorage implements TokenStorage {
  private readonly key: string;

  constructor(key: string = TOKEN_STORAGE_KEY) {
    this.key = key;
  }

  getToken(): string | null {
    try {
      return window.localStorage.getItem(this.key);
    } catch {
      return null;
    }
  }

  setToken(token: string): void {
    try {
      window.localStorage.setItem(this.key, token);
    } catch {
      // Ignore storage quota or private browsing errors.
    }
  }

  clearToken(): void {
    try {
      window.localStorage.removeItem(this.key);
    } catch {
      // Ignore storage errors.
    }
  }
}
