import { Response } from "express";
import { z } from "zod";
import { pool } from "../utils/db";
import { AuthRequest } from "../middleware/auth";
import { ContactMessage } from "../models/contact.model";
import { contactMessageSchema } from "../validators/contact.validator";

/**
 * POST /api/contact  { user_id, name, email, message }  (customers only)
 *
 * Validates the message and saves it in contact_messages. The user_id in
 * the body must be the logged-in customer's own id (from the token), so
 * nobody can send a message as someone else.
 *   - invalid or unknown fields          -> 400 with the errors for each field
 *   - user_id is not the token's user    -> 403
 *   - the customer's account is gone     -> 401
 *   - saved                              -> 201 with the message
 */
export async function sendContactMessage(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = contactMessageSchema.safeParse(req.body);
    if (!result.success) {
      const { formErrors, fieldErrors } = z.flattenError(result.error);
      res.status(400).json({
        message: "Validation failed",
        errors: { ...fieldErrors, ...(formErrors.length ? { body: formErrors } : {}) },
      });
      return;
    }

    const { user_id, name, email, message } = result.data;
    if (user_id !== req.user!.id) {
      res.status(403).json({ message: "You can only send messages as yourself" });
      return;
    }

    // Parameterised insert; the FROM users check means a deleted account saves nothing.
    const { rows } = await pool.query<ContactMessage>(
      `INSERT INTO contact_messages (user_id, name, email, message)
       SELECT id, $2, $3, $4 FROM users WHERE id = $1
       RETURNING *`,
      [user_id, name, email, message]
    );

    if (rows.length === 0) {
      res.status(401).json({ message: "Your account no longer exists" });
      return;
    }

    res.status(201).json({ contact: rows[0] });
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}
