import { Request, Response } from "express";
import { randomInt } from "crypto";
import { Resend } from "resend";
import { redis } from "../utils/redis";

/** How long a code stays valid, in seconds (VERIFICATION_CODE_TTL_SECONDS in .env). */
const CODE_TTL_SECONDS = Number(process.env.VERIFICATION_CODE_TTL_SECONDS);

/** Resend API key, read once from .env. */
const RESEND_API_KEY = process.env.RESEND_API_KEY;

/**
 * POST /send-code  { email }
 * Generates a 6-digit code, stores it in Redis under "verify:<email>"
 * for 2 minutes (Redis deletes it by itself afterwards), and emails it
 * through Resend. Asking again replaces the old code and restarts the timer.
 */
export async function sendVerificationCode(req: Request, res: Response): Promise<void> {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (!email) {
    res.status(400).json({ message: "Email is required" });
    return;
  }

  const code = randomInt(100000, 1000000).toString();
  const key = `verify:${email}`;
  await redis.set(key, code, { EX: CODE_TTL_SECONDS });

  const resend = new Resend(RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL as string,
    to: email,
    subject: "Your verification code",
    text: `Your verification code is ${code}. It expires in ${CODE_TTL_SECONDS / 60} minutes.`,
  });

  if (error) {
    await redis.del(key);
    res.status(502).json({ message: "Could not send the verification email" });
    return;
  }

  res.status(200).json({ message: "Verification code sent", expiresIn: CODE_TTL_SECONDS });
}

/**
 * POST /verify-code  { email, code }
 * Rebuilds the Redis key from the email and compares the stored code
 * with the one the user typed. A correct code is deleted straight away
 * so it can't be used twice.
 *   - email or code missing          -> 400
 *   - no code stored (expired/never) -> 410 Gone, ask for a new code
 *   - code doesn't match             -> 400
 *   - match                          -> 200
 */
export async function verifyCode(req: Request, res: Response): Promise<void> {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const code = String(req.body?.code ?? "").trim();
  if (!email || !code) {
    res.status(400).json({ message: "Email and code are required" });
    return;
  }

  const key = `verify:${email}`;
  const storedCode = await redis.get(key);

  if (!storedCode) {
    res.status(410).json({ message: "Code has expired or was never sent. Please request a new one" });
    return;
  }

  if (storedCode !== code) {
    res.status(400).json({ message: "Invalid verification code" });
    return;
  }

  await redis.del(key);
  res.status(200).json({ message: "Email verified" });
}
