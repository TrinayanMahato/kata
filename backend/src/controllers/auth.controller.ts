import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../utils/db";
import { generateToken } from "../utils/jwt";
import { z } from "zod";
import { User, PublicUser } from "../models/user.model";
import { loginSchema, registerSchema } from "../validators/auth.validator";
import { clearFailedLogins, loginBlockedFor, recordFailedLogin } from "../utils/loginAttempts";

/**
 * POST /api/auth/admin/login  { email, password }
 * Logs in an admin: finds an admin with this email, checks the password
 * against the stored hash, and returns a signed token.
 * After 5 failed attempts for an email (or 20 from an IP) in 15 minutes
 * it answers 429 with Retry-After (see utils/loginAttempts.ts).
 */
export async function adminLogin(req: Request, res: Response): Promise<void> {
  try {
    const result = loginSchema.safeParse(req.body ?? {});
    if (!result.success) {
      res.status(400).json({ message: "Validation failed", errors: z.flattenError(result.error).fieldErrors });
      return;
    }
    const { email, password } = result.data;

    const ip = req.ip ?? "unknown";
    const waitSeconds = await loginBlockedFor("admin-login", ip, email);
    if (waitSeconds > 0) {
      res.set("Retry-After", String(waitSeconds));
      res.status(429).json({ message: "Too many failed attempts. Please try again later." });
      return;
    }

    const { rows } = await pool.query<User>(
      "SELECT * FROM users WHERE LOWER(email) = LOWER($1) AND role = 'admin'",
      [email]
    );
    const admin = rows[0];

    if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
      await recordFailedLogin("admin-login", ip, email);
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    await clearFailedLogins("admin-login", email);
    const token = generateToken({ id: admin.id, role: admin.role });
    res.status(200).json({ token });
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * POST /api/auth/login  { email, password }
 * Logs in a customer: finds a customer with this email, checks the password
 * against the stored hash, and returns a signed token with the customer's
 * id, name and email: { token, user: { id, name, email } }.
 * After 5 failed attempts for an email (or 20 from an IP) in 15 minutes
 * it answers 429 with Retry-After (see utils/loginAttempts.ts).
 */
export async function customerLogin(req: Request, res: Response): Promise<void> {
  try {
    const result = loginSchema.safeParse(req.body ?? {});
    if (!result.success) {
      res.status(400).json({ message: "Validation failed", errors: z.flattenError(result.error).fieldErrors });
      return;
    }
    const { email, password } = result.data;

    const ip = req.ip ?? "unknown";
    const waitSeconds = await loginBlockedFor("login", ip, email);
    if (waitSeconds > 0) {
      res.set("Retry-After", String(waitSeconds));
      res.status(429).json({ message: "Too many failed attempts. Please try again later." });
      return;
    }

    const { rows } = await pool.query<User>(
      "SELECT * FROM users WHERE LOWER(email) = LOWER($1) AND role = 'user'",
      [email]
    );
    const customer = rows[0];

    if (!customer || !(await bcrypt.compare(password, customer.password_hash))) {
      await recordFailedLogin("login", ip, email);
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    await clearFailedLogins("login", email);
    const token = generateToken({ id: customer.id, role: customer.role });
    res.status(200).json({ token, user: { id: customer.id, name: customer.name, email: customer.email } });
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * POST /api/auth/register  { name, email, phone, password }
 * Registers a customer: hashes the password with bcrypt (only the hash
 * is stored, never the password) and saves the user with role 'user'.
 *   - a field missing or invalid   -> 400 with the errors for each field (zod)
 *   - email already registered     -> 409
 *   - saved                        -> 201 with { token, user: { id, name, email } },
 *                                     so the customer is logged in straight away
 */
export async function register(req: Request, res: Response): Promise<void> {
  try {
    const result = registerSchema.safeParse(req.body ?? {});
    if (!result.success) {
      res.status(400).json({ message: "Validation failed", errors: z.flattenError(result.error).fieldErrors });
      return;
    }
    const { name, email, phone, password } = result.data;

    const passwordHash = await bcrypt.hash(password, 10);

    try {
      const { rows } = await pool.query<PublicUser>(
        `INSERT INTO users (name, email, phone, password_hash, role)
         VALUES ($1, LOWER($2), $3, $4, 'user')
         RETURNING id, name, email, role`,
        [name, email, phone, passwordHash]
      );
      const customer = rows[0];
      const token = generateToken({ id: customer.id, role: customer.role });
      res.status(201).json({ token, user: { id: customer.id, name: customer.name, email: customer.email } });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        res.status(409).json({ message: "An account with this email already exists" });
        return;
      }
      throw error;
    }
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}
