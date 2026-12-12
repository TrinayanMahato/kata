import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setUnauthorizedHandler } from "../api/client";
import type { Role } from "../types";
import { decodeToken, isExpired, tokenStorage, userStorage, type AuthUser, type TokenPayload } from "./token";

/** The logged-in customer: id, role and expiry from the JWT, name and email from the login response. */
export type SessionUser = TokenPayload & AuthUser;

interface AuthState {
  /** The logged-in customer, or null when logged out. */
  user: SessionUser | null;
  role: Role | null;
  isAuthenticated: boolean;
  /** Stores the token and the customer's details from login or sign-up, and returns the role. */
  login: (token: string, details: AuthUser) => Role;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

/**
 * Reads the saved token and details from sessionStorage. Both are dropped
 * if the token is malformed or expired, or the details are missing or
 * belong to a different user.
 */
function loadUser(): SessionUser | null {
  localStorage.removeItem("kata.token"); // older versions kept the token here
  const token = tokenStorage.get();
  const payload = token ? decodeToken(token) : null;
  const details = userStorage.get();
  if (!payload || isExpired(payload) || !details || details.id !== payload.id) {
    tokenStorage.clear();
    userStorage.clear();
    return null;
  }
  return { ...payload, name: details.name, email: details.email };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(loadUser);

  const logout = useCallback(() => {
    tokenStorage.clear();
    userStorage.clear();
    setUser(null);
  }, []);

  const login = useCallback((token: string, details: AuthUser) => {
    const payload = decodeToken(token);
    if (!payload || details.id !== payload.id) throw new Error("The server returned an invalid token");
    const stored: AuthUser = { id: details.id, name: details.name, email: details.email };
    tokenStorage.set(token);
    userStorage.set(stored);
    setUser({ ...payload, name: stored.name, email: stored.email });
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
