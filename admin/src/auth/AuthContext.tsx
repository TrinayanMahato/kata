import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setUnauthorizedHandler } from "../api/client";
import { decodeToken, isExpired, tokenStorage, type TokenPayload } from "./token";

interface AuthState {
  /** The logged-in admin (id and role from the JWT), or null when logged out. */
  admin: TokenPayload | null;
  /** Stores the token returned by the admin login endpoint. */
  login: (token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Reads a saved token, dropping it unless it is a valid, unexpired admin token. */
function loadAdmin(): TokenPayload | null {
  localStorage.removeItem("kata.admin.token"); // older versions kept the token here
  const token = tokenStorage.get();
  const payload = token ? decodeToken(token) : null;
  if (!payload || payload.role !== "admin" || isExpired(payload)) {
    tokenStorage.clear();
    return null;
  }
  return payload;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<TokenPayload | null>(loadAdmin);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setAdmin(null);
  }, []);

  const login = useCallback((token: string) => {
    const payload = decodeToken(token);
    if (!payload || payload.role !== "admin") throw new Error("This account is not an admin");
    tokenStorage.set(token);
    setAdmin(payload);
  }, []);

  // The backend rejected the token (expired or invalid): log out.
  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  // Log out automatically when the token expires while the page is open.
  useEffect(() => {
    if (!admin) return;
    const timer = window.setTimeout(logout, Math.max(0, admin.exp * 1000 - Date.now()));
    return () => window.clearTimeout(timer);
  }, [admin, logout]);

  const value = useMemo<AuthState>(() => ({ admin, login, logout }), [admin, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
