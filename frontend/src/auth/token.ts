import type { Role } from "../types";

/** What the backend puts inside the JWT (see backend/src/utils/jwt.ts). */
export interface TokenPayload {
  id: string;
  role: Role;
  /** Expiry time, in seconds since 1970. */
  exp: number;
}

/** The customer's details the backend sends with the token at login and sign-up. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

const STORAGE_KEY = "kata.token";
const USER_KEY = "kata.user";

/**
 * Reads the payload of a JWT without verifying it. The browser can't check
 * the signature (only the backend knows the secret); the backend verifies
 * every request, so this is only used to decide what to show.
 */
export function decodeToken(token: string): TokenPayload | null {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    if (payload.role !== "user" || typeof payload.exp !== "number") return null;
    return payload as TokenPayload;
  } catch {
    return null;
  }
}

export function isExpired(payload: TokenPayload): boolean {
  return payload.exp * 1000 <= Date.now();
}

/**
 * The token and the customer's details live in sessionStorage: they stay
 * while the tab is open (and across reloads) and are gone when it closes.
 */
export const tokenStorage = {
  get: () => sessionStorage.getItem(STORAGE_KEY),
  set: (token: string) => sessionStorage.setItem(STORAGE_KEY, token),
  clear: () => sessionStorage.removeItem(STORAGE_KEY),
};

export const userStorage = {
  get: (): AuthUser | null => {
    try {
      return JSON.parse(sessionStorage.getItem(USER_KEY) ?? "null");
    } catch {
      return null;
    }
  },
  set: (user: AuthUser) => sessionStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => sessionStorage.removeItem(USER_KEY),
};
