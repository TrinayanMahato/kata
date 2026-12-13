/**
 * users table: everyone who can log in, customers and admins alike.
 *
 * - email is unique regardless of letter case (Foo@x.com == foo@x.com).
 * - Only a bcrypt hash of the password is stored, never the password.
 * - role defaults to 'user'; admins are created by a seed script, never
 *   through the public register endpoint.
 */

export type UserRole = "user" | "admin";

/** One row of the users table, as pg returns it. */
export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: UserRole;
  created_at: Date;
}

/** A user safe to send to the client (no password hash). */
export type PublicUser = Omit<User, "password_hash">;

export const createUsersTable = `
  CREATE TABLE IF NOT EXISTS users (
    id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL,
    phone         VARCHAR(20),
    password_hash TEXT         NOT NULL,
    role          VARCHAR(10)  NOT NULL DEFAULT 'user'
                  CHECK (role IN ('user', 'admin')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
  );

  CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (LOWER(email));

  -- The admin's bookings search matches part of an email (ILIKE '%priya%').
  CREATE INDEX IF NOT EXISTS users_email_trgm_idx ON users USING gin (email gin_trgm_ops);
`;
