import jwt, { SignOptions } from "jsonwebtoken";
import { UserRole } from "../models/user.model";

/** What is stored inside the token. */
export interface TokenPayload {
  id: string;
  role: UserRole;
}

export function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set. Add it to backend/.env");
  return secret;
}

/**
 * Signs a JWT with the user's id and role. The login and signup
 * controllers call this and send the returned token to the frontend.
 */
export function generateToken(payload: TokenPayload): string {
  return jwt.sign({ id: payload.id, role: payload.role }, getSecret(), {
    expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as SignOptions["expiresIn"],
  });
}
