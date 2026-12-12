import { z } from "zod";

/**
 * Rules for the body of POST /api/contact.
 * The customer sends their user_id, name, email and message; any other
 * field (id, created_at, ...) is rejected. Text is trimmed and the email
 * is stored in lower case.
 */
export const contactMessageSchema = z
  .object({
    user_id: z.uuid({ message: "Invalid user id" }),
    name: z
      .string({ message: "Name is required" })
      .trim()
      .min(1, "Name is required")
      .max(100, "Name must be at most 100 characters"),
    email: z
      .string({ message: "Email is required" })
      .trim()
      .toLowerCase()
      .pipe(z.email({ message: "Enter a valid email" }).max(254, "Email must be at most 254 characters")),
    message: z
      .string({ message: "Message is required" })
      .trim()
      .min(1, "Message is required")
      .max(2000, "Message must be at most 2000 characters"),
  })
  .strict();

export type ContactMessageInput = z.infer<typeof contactMessageSchema>;
