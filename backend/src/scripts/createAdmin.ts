/**
 * Creates an admin account (there is no admin sign-up on purpose):
 *   npm run create:admin -- --name "Asha" --email asha@example.com --password "S3cure-pass"
 * Optional: --phone 9876543210. Uses the main database (DATABASE_URL).
 * The name, email and password follow the same rules as customer sign-up.
 * An email that already has an account is refused, never changed.
 */
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool } from "../utils/db";
import { createSchema } from "../models/schema";
import { registerSchema } from "../validators/auth.validator";

const USAGE =
  'Usage: npm run create:admin -- --name "Asha Admin" --email asha@example.com --password "S3cure-pass" [--phone 9876543210]';

const adminSchema = registerSchema.extend({ phone: registerSchema.shape.phone.optional() });

/** Reads --key value pairs from the command line. */
function readArgs(argv: string[]): Record<string, string> {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--") && argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) {
      args[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

async function main(): Promise<void> {
  const result = adminSchema.safeParse(readArgs(process.argv.slice(2)));
  if (!result.success) {
    for (const [field, messages] of Object.entries(z.flattenError(result.error).fieldErrors)) {
      console.error(`  --${field}: ${(messages as string[]).join(", ")}`);
    }
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  const { name, email, phone, password } = result.data;

  await createSchema(pool);
  const existing = await pool.query<{ role: string }>("SELECT role FROM users WHERE LOWER(email) = LOWER($1)", [email]);
  if (existing.rows[0]) {
    console.error(`An account with ${email} already exists (role: ${existing.rows[0].role}). Use another email.`);
    process.exitCode = 1;
    return;
  }

  const hash = await bcrypt.hash(password, 10);
  await pool.query("INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, 'admin')", [
    name,
    email,
    phone ?? null,
    hash,
  ]);
  console.log(`Admin created: ${name} <${email}>. Log in at the admin portal (http://localhost:5174).`);
}

main()
  .catch((error) => {
    console.error("Could not create the admin:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
