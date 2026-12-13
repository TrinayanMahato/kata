import type { Role } from "../types";

/** What the backend puts inside the JWT (see backend/src/utils/jwt.ts). */
export interface TokenPayload {
  id: string;
  role: Role;
  /** Expiry time, in seconds since 1970. */
  exp: number;
}

const STORAGE_KEY = "kata.admin.token";

/**
 * Reads the payload of a JWT without verifying it. The browser can't check
 * the signature (only the backend knows the secret); the backend verifies
 * every request, so this is only used to decide what to show.
 */
export function decodeToken(token: string): TokenPayload | null {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    if ((payload.role !== "user" && payload.role !== "admin") || typeof payload.exp !== "number") return null;
    return payload as TokenPayload;
  } catch {
    return null;
  }
}

export function isExpired(payload: TokenPayload): boolean {
  return payload.exp * 1000 <= Date.now();
}

/**
 * The token lives in sessionStorage: it stays while the tab is open (and
 * across reloads) and is gone when the tab closes, so an admin session
 * doesn't outlive the tab on a shared computer.
 */
export const tokenStorage = {
  get: () => sessionStorage.getItem(STORAGE_KEY),
  set: (token: string) => sessionStorage.setItem(STORAGE_KEY, token),
  clear: () => sessionStorage.removeItem(STORAGE_KEY),
};
