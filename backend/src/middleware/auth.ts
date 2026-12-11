
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UserRole } from "../models/user.model";
import { TokenPayload, getSecret } from "../utils/jwt";

/** Request with the logged-in user attached by `authorize`. */
export interface AuthRequest extends Request {
  user?: TokenPayload;
}

/**
 * Authorization middleware: authorize("admin") or authorize("user").
 * Reads the token from the "Authorization: Bearer <token>" header,
 * checks it was signed by us and has not expired, and checks the role.
 *   - no token / bad or expired token -> 401 Unauthorized
 *   - valid token but wrong role      -> 403 Forbidden
 *   - otherwise attaches the user to req.user and calls next()
 */
export function authorize(role: UserRole) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;

    if (!token) {
      res.status(401).json({ message: "Authentication token is missing" });
      return;
    }

    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, getSecret()) as TokenPayload;
    } catch {
      res.status(401).json({ message: "Invalid or expired token" });
      return;
    }

    if (payload.role !== role) {
      res.status(403).json({ message: `Only ${role}s can do this` });
      return;
    }

    req.user = { id: payload.id, role: payload.role };
    next();
  };
}
