/**
 * Escapes the LIKE/ILIKE wildcards % and _ (and the escape character \
 * itself) so they match literally. Searching for "50%" then finds "50%"
 * instead of everything that starts with "50".
 *
 * Use it on the user's text before adding your own wildcards, and send
 * the result as a query parameter:
 *   values.push(`%${escapeLike(name)}%`);  // ... WHERE name ILIKE $1
 *
 * PostgreSQL's default LIKE escape character is the backslash.
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}
