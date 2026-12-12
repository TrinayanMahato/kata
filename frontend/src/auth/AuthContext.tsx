import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setUnauthorizedHandler } from "../api/client";
import type { Role } from "../types";
import { decodeToken, isExpired, tokenStorage, type TokenPayload } from "./token";

interface AuthState {
  /** The logged-in user (id and role from the JWT), or null when logged out. */
  user: TokenPayload | null;
  role: Role | null;
  isAuthenticated: boolean;
  /** Stores the token returned by the login endpoint and returns the role inside it. */
  login: (token: string) => Role;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Reads a saved token, dropping it if it is malformed or expired. */
function loadUser(): TokenPayload | null {
  const token = tokenStorage.get();
  const payload = token ? decodeToken(token) : null;
  if (!payload || isExpired(payload)) {
    tokenStorage.clear();
    return null;
  }
  return payload;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<TokenPayload | null>(loadUser);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  const login = useCallback((token: string) => {
    const payload = decodeToken(token);
    if (!payload) throw new Error("The server returned an invalid token");
    tokenStorage.set(token);
    setUser(payload);
    return payload.role;
  }, []);

  // The backend rejected the token (expired or invalid): log out.
  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  // Log out automatically when the token expires while the page is open.
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(logout, Math.max(0, user.exp * 1000 - Date.now()));
    return () => window.clearTimeout(timer);
  }, [user, logout]);

  const value = useMemo<AuthState>(
    () => ({ user, role: user?.role ?? null, isAuthenticated: user !== null, login, logout }),
    [user, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
