import { z } from "zod";

/** An email address: trimmed, lower-cased, valid and at most 254 characters. */
const emailField = z
  .string({ message: "Email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid email" }).max(254, "Email must be at most 254 characters"));

/** bcrypt only uses the first 72 bytes of a password, so longer ones are refused. */
const passwordField = z
  .string({ message: "Password is required" })
  .min(1, "Password is required")
  .max(72, "Password must be at most 72 characters");

/**
 * Body of POST /api/auth/register. Other fields (e.g. role) are dropped,
 * so a sign-up always creates a customer.
 */
export const registerSchema = z.object({
  name: z
    .string({ message: "Name is required" })
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  email: emailField,
  phone: z
    .string({ message: "Phone is required" })
    .trim()
    .regex(/^\d{10}$/, "Enter a 10-digit phone number"),
  password: passwordField.min(8, "Password must be at least 8 characters"),
});

/** Body of POST /api/auth/login and POST /api/auth/admin/login. */
export const loginSchema = z.object({
  email: emailField,
  password: passwordField,
});

/** Body of POST /api/auth/send-code. */
export const sendCodeSchema = z.object({
  email: emailField,
});

/** Body of POST /api/auth/verify-code: the email and the 6-digit code that was sent to it. */
export const verifyCodeSchema = z.object({
  email: emailField,
  code: z
    .string({ message: "Code is required" })
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
});
