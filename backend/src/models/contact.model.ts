/**
 * contact_messages table: one row per message sent from the Contact us page.
 *
 * - user_id links the message to the customer who sent it.
 * - name and email are what the customer typed in the form, kept as sent
 *   so the reply goes where they asked.
 */

/** One row of the contact_messages table, as pg returns it. */
export interface ContactMessage {
  id: string;
  user_id: string;
  name: string;
  email: string;
  message: string;
  created_at: Date;
}

export const createContactMessagesTable = `
  CREATE TABLE IF NOT EXISTS contact_messages (
    id         UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(100)  NOT NULL,
    email      VARCHAR(254)  NOT NULL,
    message    VARCHAR(2000) NOT NULL,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS contact_messages_user_id_idx ON contact_messages (user_id);
`;
