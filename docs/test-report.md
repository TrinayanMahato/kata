# Backend test report

Generated on 2026-12-13 from the backend test suite (Jest + Supertest against a real PostgreSQL test database and Redis).

Reproduce it from `backend/`:

```bash
npx jest --runInBand --coverage --collectCoverageFrom='src/**/*.ts'
```

## Result

**272 of 272 tests passed** in 20 suites, 0 failed.

| Suite | Tests | Result |
|---|---:|---|
| `test/auth.test.ts` | 19 | ✅ passed |
| `test/auth.validation.test.ts` | 26 | ✅ passed |
| `test/bookings.all.test.ts` | 12 | ✅ passed |
| `test/bookings.cancel.test.ts` | 13 | ✅ passed |
| `test/bookings.create.test.ts` | 19 | ✅ passed |
| `test/bookings.email-filter.test.ts` | 11 | ✅ passed |
| `test/bookings.me.test.ts` | 8 | ✅ passed |
| `test/contact.test.ts` | 17 | ✅ passed |
| `test/cors.test.ts` | 7 | ✅ passed |
| `test/events.addSeats.test.ts` | 14 | ✅ passed |
| `test/events.create.test.ts` | 15 | ✅ passed |
| `test/events.delete.test.ts` | 10 | ✅ passed |
| `test/events.list.test.ts` | 6 | ✅ passed |
| `test/events.page-size.test.ts` | 3 | ✅ passed |
| `test/events.pagination.test.ts` | 11 | ✅ passed |
| `test/events.search.test.ts` | 20 | ✅ passed |
| `test/events.update.test.ts` | 17 | ✅ passed |
| `test/indexes.test.ts` | 12 | ✅ passed |
| `test/rate-limit.test.ts` | 15 | ✅ passed |
| `test/server-errors.test.ts` | 17 | ✅ passed |

## Coverage

```
Statements   : 95.87% ( 650/678 )
Branches     : 89.52% ( 188/210 )
Functions    : 93.47% ( 43/46 )
Lines        : 96.32% ( 602/625 )
```

Per file (files loaded by the tests; `server.ts` and the setup scripts in `src/scripts/` are not tested):

```
-----------------------------|---------|----------|---------|---------|-------------------
File                         | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-----------------------------|---------|----------|---------|---------|-------------------
All files                    |   95.87 |    89.52 |   93.47 |   96.32 |                   
 src                         |   91.66 |    83.33 |     100 |   94.11 |                   
  app.ts                     |   91.66 |    83.33 |     100 |   94.11 | 62-63             
 src/controllers             |   97.34 |    92.66 |     100 |   97.51 |                   
  auth.controller.ts         |     100 |    83.33 |     100 |     100 | 19,26,66,73,114   
  booking.controller.ts      |   94.92 |    95.65 |     100 |   94.81 | 102-108,372-373   
  contact.controller.ts      |     100 |      100 |     100 |     100 |                   
  event.controller.ts        |   99.22 |       98 |     100 |     100 | 215               
  verification.controller.ts |   94.33 |    81.25 |     100 |   94.33 | 46-48             
 src/middleware              |     100 |    94.11 |     100 |     100 |                   
  auth.ts                    |     100 |      100 |     100 |     100 |                   
  rateLimit.ts               |     100 |     90.9 |     100 |     100 | 5                 
 src/models                  |    93.1 |        0 |     100 |   91.66 |                   
  booking.model.ts           |     100 |      100 |     100 |     100 |                   
  contact.model.ts           |     100 |      100 |     100 |     100 |                   
  event.model.ts             |     100 |      100 |     100 |     100 |                   
  schema.ts                  |   89.47 |        0 |     100 |   89.47 | 41-42             
  user.model.ts              |     100 |      100 |     100 |     100 |                   
 src/routes                  |     100 |      100 |     100 |     100 |                   
  auth.routes.ts             |     100 |      100 |     100 |     100 |                   
  booking.routes.ts          |     100 |      100 |     100 |     100 |                   
  contact.routes.ts          |     100 |      100 |     100 |     100 |                   
  event.routes.ts            |     100 |      100 |     100 |     100 |                   
 src/utils                   |   78.94 |     62.5 |      75 |   81.25 |                   
  db.ts                      |      50 |       50 |       0 |   42.85 | 14-17             
  escapeLike.ts              |     100 |      100 |     100 |     100 |                   
  jwt.ts                     |    87.5 |       50 |     100 |     100 | 12-22             
  loginAttempts.ts           |    93.1 |      100 |     100 |      92 | 50,59             
  redis.ts                   |      50 |        0 |       0 |   57.14 | 8-10              
 src/validators              |     100 |    92.85 |     100 |     100 |                   
  auth.validator.ts          |     100 |      100 |     100 |     100 |                   
  booking.validator.ts       |     100 |      100 |     100 |     100 |                   
  contact.validator.ts       |     100 |      100 |     100 |     100 |                   
  event.validator.ts         |     100 |    92.85 |     100 |     100 | 47                
-----------------------------|---------|----------|---------|---------|-------------------
```

## Every test

### `test/auth.test.ts`

- ✅ POST /api/auth/register (customer sign-up) › creates a customer and returns a token with the user's id, name and email (201)
- ✅ POST /api/auth/register (customer sign-up) › saves the customer with their phone number
- ✅ POST /api/auth/register (customer sign-up) › stores only a bcrypt hash of the password, never the password
- ✅ POST /api/auth/register (customer sign-up) › always registers a customer, even if the body asks for admin
- ✅ POST /api/auth/register (customer sign-up) › rejects a second account with the same email, in any case (409)
- ✅ POST /api/auth/register (customer sign-up) › rejects a sign-up without name (400)
- ✅ POST /api/auth/register (customer sign-up) › rejects a sign-up without email (400)
- ✅ POST /api/auth/register (customer sign-up) › rejects a sign-up without phone (400)
- ✅ POST /api/auth/register (customer sign-up) › rejects a sign-up without password (400)
- ✅ POST /api/auth/login (customer login) › returns a customer token and the user's id, name and email (200)
- ✅ POST /api/auth/login (customer login) › ignores the case of the email
- ✅ POST /api/auth/login (customer login) › rejects a wrong password (401)
- ✅ POST /api/auth/login (customer login) › rejects an email that is not registered (401)
- ✅ POST /api/auth/login (customer login) › does not log in an admin: admins use /api/auth/admin/login (401)
- ✅ POST /api/auth/login (customer login) › rejects a login without email or password (400)
- ✅ POST /api/auth/admin/login (admin portal login) › returns an admin token for the admin's email and password (200)
- ✅ POST /api/auth/admin/login (admin portal login) › does not log in a customer (401)
- ✅ old auth paths › /api/auth/signup no longer exists (404)
- ✅ old auth paths › /api/auth/customer/login no longer exists (404)

### `test/auth.validation.test.ts`

- ✅ POST /api/auth/register validation › rejects an invalid email (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid email (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid phone (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid phone (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid phone (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid password (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid password (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid name (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid name (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid name (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid password (400) and saves nothing
- ✅ POST /api/auth/register validation › rejects an invalid email (400) and saves nothing
- ✅ POST /api/auth/register validation › trims the name and accepts a valid sign-up (201)
- ✅ POST /api/auth/login and /api/auth/admin/login validation › /login rejects an email that is not an email (400)
- ✅ POST /api/auth/login and /api/auth/admin/login validation › /admin/login rejects an email that is not an email (400)
- ✅ POST /api/auth/login and /api/auth/admin/login validation › /login rejects fields of the wrong type (400)
- ✅ POST /api/auth/login and /api/auth/admin/login validation › /admin/login rejects fields of the wrong type (400)
- ✅ POST /api/auth/login and /api/auth/admin/login validation › /login rejects a password longer than 72 characters (400)
- ✅ POST /api/auth/login and /api/auth/admin/login validation › /admin/login rejects a password longer than 72 characters (400)
- ✅ POST /api/auth/send-code and /api/auth/verify-code validation › send-code rejects {} without sending anything (400)
- ✅ POST /api/auth/send-code and /api/auth/verify-code validation › send-code rejects {"email":"not-an-email"} without sending anything (400)
- ✅ POST /api/auth/send-code and /api/auth/verify-code validation › send-code rejects {"email":12345} without sending anything (400)
- ✅ POST /api/auth/send-code and /api/auth/verify-code validation › verify-code rejects a bad code (400)
- ✅ POST /api/auth/send-code and /api/auth/verify-code validation › verify-code rejects a bad code (400)
- ✅ POST /api/auth/send-code and /api/auth/verify-code validation › verify-code rejects a bad code (400)
- ✅ POST /api/auth/send-code and /api/auth/verify-code validation › verify-code rejects a bad email (400)

### `test/bookings.all.test.ts`

- ✅ GET /api/bookings (admin: every customer's bookings) › returns only the 10 newest bookings of all customers, not all of them
- ✅ GET /api/bookings (admin: every customer's bookings) › returns the remaining bookings on page 2 (for Load more)
- ✅ GET /api/bookings (admin: every customer's bookings) › returns an empty list past the last page
- ✅ GET /api/bookings (admin: every customer's bookings) › includes who booked, which event, and cancelled bookings with their status
- ✅ GET /api/bookings (admin: every customer's bookings) › never sends the customers' password hashes
- ✅ GET /api/bookings (admin: every customer's bookings) › rejects page=0 (400)
- ✅ GET /api/bookings (admin: every customer's bookings) › rejects page=-1 (400)
- ✅ GET /api/bookings (admin: every customer's bookings) › rejects page=1.5 (400)
- ✅ GET /api/bookings (admin: every customer's bookings) › rejects page=abc (400)
- ✅ GET /api/bookings (admin: every customer's bookings) › refuses a customer (403)
- ✅ GET /api/bookings (admin: every customer's bookings) › refuses a request without a token (401)
- ✅ GET /api/bookings with no bookings › returns an empty list, not an error

### `test/bookings.cancel.test.ts`

- ✅ POST /api/bookings/:id/cancel (owner cancels a booking) › marks the booking cancelled with the cancelled date, and returns its seats
- ✅ POST /api/bookings/:id/cancel (owner cancels a booking) › keeps the booking row (cancelling is not deleting)
- ✅ POST /api/bookings/:id/cancel (owner cancels a booking) › refuses to cancel the same booking twice (409)
- ✅ POST /api/bookings/:id/cancel (owner cancels a booking) › returns the seats only once when two cancel requests race
- ✅ POST /api/bookings/:id/cancel (owner cancels a booking) › refuses to cancel once the event has started (400)
- ✅ POST /api/bookings/:id/cancel: only the user who made it › does not let another customer cancel someone else's booking (403)
- ✅ POST /api/bookings/:id/cancel: only the user who made it › does not let an admin cancel a customer's booking (403)
- ✅ POST /api/bookings/:id/cancel: only the user who made it › rejects a valid token whose user no longer exists (401)
- ✅ POST /api/bookings/:id/cancel: only the user who made it › rejects a request without a token (401)
- ✅ POST /api/bookings/:id/cancel: validation › returns 404 for a booking that does not exist
- ✅ POST /api/bookings/:id/cancel: validation › rejects the invalid booking id "not-an-id" with 400
- ✅ POST /api/bookings/:id/cancel: validation › rejects the invalid booking id "123" with 400
- ✅ POST /api/bookings/:id/cancel: validation › rejects the invalid booking id "' OR '1'='1" with 400

### `test/bookings.create.test.ts`

- ✅ POST /api/events/:id/book (customer books tickets) › books tickets, stores the booking and reduces the seats available
- ✅ POST /api/events/:id/book (customer books tickets) › can book exactly the last remaining seats
- ✅ POST /api/events/:id/book (customer books tickets) › refuses more tickets than seats available (409) and changes nothing
- ✅ POST /api/events/:id/book (customer books tickets) › refuses to book a sold-out event (409)
- ✅ POST /api/events/:id/book (customer books tickets) › refuses to book an event that has already started (400)
- ✅ POST /api/events/:id/book (customer books tickets) › never overbooks when two customers race for the last seats
- ✅ POST /api/events/:id/book (customer books tickets) › returns 404 for an event that does not exist
- ✅ POST /api/events/:id/book (customer books tickets) › returns 400 for an id that is not a valid event id
- ✅ POST /api/events/:id/book: validation › rejects the booking with 400 when tickets is zero, and seats do not change
- ✅ POST /api/events/:id/book: validation › rejects the booking with 400 when tickets is negative, and seats do not change
- ✅ POST /api/events/:id/book: validation › rejects the booking with 400 when tickets is not a whole number, and seats do not change
- ✅ POST /api/events/:id/book: validation › rejects the booking with 400 when tickets is text, and seats do not change
- ✅ POST /api/events/:id/book: validation › rejects the booking with 400 when tickets is missing, and seats do not change
- ✅ POST /api/events/:id/book: validation › rejects a body that tries to set unitPrice (only the backend sets it)
- ✅ POST /api/events/:id/book: validation › rejects a body that tries to set totalPrice (only the backend sets it)
- ✅ POST /api/events/:id/book: validation › rejects a body that tries to set status (only the backend sets it)
- ✅ POST /api/events/:id/book: validation › rejects a body that tries to set eventId (only the backend sets it)
- ✅ POST /api/events/:id/book: authorization › does not let an admin book tickets (403)
- ✅ POST /api/events/:id/book: authorization › does not let a request without a token book tickets (401)

### `test/bookings.email-filter.test.ts`

- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › returns only the bookings of the customer with that email, newest first
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › ignores upper and lower case
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › matches part of an email
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › pages the filtered bookings 10 at a time (Load more)
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › returns an empty list when no customer's email matches
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › treats an empty email as no filter
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › treats LIKE wildcards in "%" as plain characters
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › treats LIKE wildcards in "_" as plain characters
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › treats LIKE wildcards in "%@x.com" as plain characters
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › sends the email to the database as a parameter, so SQL in it is not run
- ✅ GET /api/bookings?email= (admin: filter bookings by customer email) › rejects an email longer than 254 characters (400)

### `test/bookings.me.test.ts`

- ✅ GET /api/bookings/me (logged-in customer's bookings) › returns only the logged-in user's bookings, newest first
- ✅ GET /api/bookings/me (logged-in customer's bookings) › returns every booking field plus the event details the page needs
- ✅ GET /api/bookings/me (logged-in customer's bookings) › includes cancelled bookings with their status
- ✅ GET /api/bookings/me (logged-in customer's bookings) › returns an empty list for a user with no bookings
- ✅ GET /api/bookings/me: validating the user › rejects a valid token whose user no longer exists (401)
- ✅ GET /api/bookings/me: validating the user › rejects a request without a token (401)
- ✅ GET /api/bookings/me: validating the user › rejects a forged token (401)
- ✅ GET /api/bookings/me: validating the user › does not let an admin use the customer bookings page (403)

### `test/contact.test.ts`

- ✅ POST /api/contact (customer sends a message) › saves the message with the user, name, email and message (201)
- ✅ POST /api/contact (customer sends a message) › trims spaces and stores the email in lower case
- ✅ POST /api/contact (customer sends a message) › refuses a user_id that is not the logged-in customer's (403)
- ✅ POST /api/contact (customer sends a message) › refuses a request without a token (401)
- ✅ POST /api/contact (customer sends a message) › refuses an admin: only customers send messages (403)
- ✅ POST /api/contact (customer sends a message) › refuses a customer whose account no longer exists (401)
- ✅ POST /api/contact (customer sends a message) › rejects a message without user_id (400)
- ✅ POST /api/contact (customer sends a message) › rejects a message without name (400)
- ✅ POST /api/contact (customer sends a message) › rejects a message without email (400)
- ✅ POST /api/contact (customer sends a message) › rejects a message without message (400)
- ✅ POST /api/contact (customer sends a message) › rejects an invalid user_id (400)
- ✅ POST /api/contact (customer sends a message) › rejects an invalid email (400)
- ✅ POST /api/contact (customer sends a message) › rejects an invalid name (400)
- ✅ POST /api/contact (customer sends a message) › rejects an invalid name (400)
- ✅ POST /api/contact (customer sends a message) › rejects an invalid message (400)
- ✅ POST /api/contact (customer sends a message) › rejects an invalid message (400)
- ✅ POST /api/contact (customer sends a message) › rejects fields it does not know, e.g. created_at (400)

### `test/cors.test.ts`

- ✅ CORS for the deployed sites › lets https://tickets.example.com read API responses
- ✅ CORS for the deployed sites › lets https://admin.example.com read API responses
- ✅ CORS for the deployed sites › does not let any other site read API responses
- ✅ CORS for the deployed sites › adds no CORS headers to requests without an Origin (same site, curl, the Vite proxy)
- ✅ CORS for the deployed sites › answers an allowed site's preflight with 204, the methods and the Authorization header
- ✅ CORS for the deployed sites › gives another site's preflight no CORS headers, so the browser blocks the request
- ✅ CORS for the deployed sites › does not count preflights against the 100-per-minute API rate limit

### `test/events.addSeats.test.ts`

- ✅ POST /api/events/:id/add-seats (admin adds seats) › adds the seats to both total and available, keeping booked seats booked
- ✅ POST /api/events/:id/add-seats (admin adds seats) › re-opens a sold-out event
- ✅ POST /api/events/:id/add-seats (admin adds seats) › refuses to add seats to an event that has already started (400)
- ✅ POST /api/events/:id/add-seats (admin adds seats) › returns 404 for an event that does not exist
- ✅ POST /api/events/:id/add-seats (admin adds seats) › returns 400 for an id that is not a valid event id
- ✅ POST /api/events/:id/add-seats: validation › rejects the request with 400 when seats is zero, and seats do not change
- ✅ POST /api/events/:id/add-seats: validation › rejects the request with 400 when seats is negative, and seats do not change
- ✅ POST /api/events/:id/add-seats: validation › rejects the request with 400 when seats is not a whole number, and seats do not change
- ✅ POST /api/events/:id/add-seats: validation › rejects the request with 400 when seats is text, and seats do not change
- ✅ POST /api/events/:id/add-seats: validation › rejects the request with 400 when seats is missing, and seats do not change
- ✅ POST /api/events/:id/add-seats: validation › rejects the request with 400 when seats is above 100000, and seats do not change
- ✅ POST /api/events/:id/add-seats: validation › rejects other fields such as seatsAvailable or totalSeats
- ✅ POST /api/events/:id/add-seats: authorization › does not let a customer add seats (403)
- ✅ POST /api/events/:id/add-seats: authorization › does not let a request without a token add seats (401)

### `test/events.create.test.ts`

- ✅ POST /api/events (admin creates an event) › lets an admin create an event, with all seats available
- ✅ POST /api/events (admin creates an event) › rejects a duplicate event code with 409
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when name is missing
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when name is blank
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when eventCode is missing
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when venue is missing
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when category is not allowed
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when dateTime is not a date
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when dateTime is in the past
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when price is negative
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when price is not a number
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when totalSeats is zero
- ✅ POST /api/events (admin creates an event) › rejects invalid data with 400 when totalSeats is not a whole number
- ✅ POST /api/events (admin creates an event) › does not let a customer create an event (403)
- ✅ POST /api/events (admin creates an event) › does not let an unauthenticated request create an event (401)

### `test/events.delete.test.ts`

- ✅ DELETE /api/events/:id (admin deletes an event) › lets an admin delete an event and removes it from the database
- ✅ DELETE /api/events/:id (admin deletes an event) › returns 404 when deleting the same event twice
- ✅ DELETE /api/events/:id (admin deletes an event) › returns 404 for an event that does not exist
- ✅ DELETE /api/events/:id (admin deletes an event) › refuses to delete an event that has bookings (409)
- ✅ DELETE /api/events/:id: validation › rejects the invalid id "not-an-id" with 400
- ✅ DELETE /api/events/:id: validation › rejects the invalid id "123" with 400
- ✅ DELETE /api/events/:id: validation › rejects the invalid id "' OR '1'='1" with 400
- ✅ DELETE /api/events/:id: authorization › does not let a customer delete an event (403)
- ✅ DELETE /api/events/:id: authorization › does not let a request without a token delete an event (401)
- ✅ DELETE /api/events/:id: authorization › does not accept a forged admin token (401)

### `test/events.list.test.ts`

- ✅ GET /api/events (list upcoming events) › returns only upcoming events to an admin, soonest first
- ✅ GET /api/events (list upcoming events) › returns the same upcoming events to a logged-in customer
- ✅ GET /api/events (list upcoming events) › returns every field the frontend needs for each event
- ✅ GET /api/events (list upcoming events) › is public: a guest without a token sees the upcoming events
- ✅ GET /api/events (list upcoming events) › ignores an invalid token instead of rejecting the guest
- ✅ GET /api/events with no upcoming events › returns an empty list, not an error

### `test/events.page-size.test.ts`

- ✅ Events are returned 9 per page › GET /api/events returns the 9 soonest events and says there are more
- ✅ Events are returned 9 per page › GET /api/events?page=2 starts at the 10th event
- ✅ Events are returned 9 per page › GET /api/events/search returns 9 matches per page

### `test/events.pagination.test.ts`

- ✅ GET /api/events: 9 events per page › returns only the 9 soonest upcoming events, not all of them
- ✅ GET /api/events: 9 events per page › returns the next events on page 2, and says there are no more
- ✅ GET /api/events: 9 events per page › returns an empty list past the last page
- ✅ GET /api/events: 9 events per page › rejects page=0 (400)
- ✅ GET /api/events: 9 events per page › rejects page=-1 (400)
- ✅ GET /api/events: 9 events per page › rejects page=1.5 (400)
- ✅ GET /api/events: 9 events per page › rejects page=abc (400)
- ✅ GET /api/events/search: 9 events per page › returns only the first 9 matches, not all of them
- ✅ GET /api/events/search: 9 events per page › returns only upcoming matches when the frontend sends dateFrom = now
- ✅ GET /api/events/search: 9 events per page › returns the remaining matches on page 2
- ✅ GET /api/events/search: 9 events per page › rejects an invalid page (400)

### `test/events.search.test.ts`

- ✅ GET /api/events/search: filters › finds events by part of the name, ignoring case
- ✅ GET /api/events/search: filters › finds events by part of the venue, ignoring case
- ✅ GET /api/events/search: filters › finds events by category
- ✅ GET /api/events/search: filters › finds events inside a date range
- ✅ GET /api/events/search: filters › includes the whole last day when dateTo is a plain date
- ✅ GET /api/events/search: filters › finds events inside a price range (inclusive)
- ✅ GET /api/events/search: filters › combines several filters (all must match)
- ✅ GET /api/events/search: filters › returns every event, soonest first, when no filter is given
- ✅ GET /api/events/search: filters › returns an empty list when nothing matches
- ✅ GET /api/events/search: filters › treats % and _ in the search text as plain characters, not wildcards
- ✅ GET /api/events/search: filters › is safe against SQL injection in the search text
- ✅ GET /api/events/search: validation › rejects the search with 400 when category is not allowed
- ✅ GET /api/events/search: validation › rejects the search with 400 when minPrice is not a number
- ✅ GET /api/events/search: validation › rejects the search with 400 when maxPrice is negative
- ✅ GET /api/events/search: validation › rejects the search with 400 when dateFrom is not a date
- ✅ GET /api/events/search: validation › rejects the search with 400 when minPrice is above maxPrice
- ✅ GET /api/events/search: validation › rejects the search with 400 when dateFrom is after dateTo
- ✅ GET /api/events/search: access › lets an admin search too
- ✅ GET /api/events/search: access › is public: a guest without a token can search
- ✅ GET /api/events/search: access › still validates a guest's filters (400)

### `test/events.update.test.ts`

- ✅ PUT /api/events/:id (admin updates an event) › updates only the fields sent and leaves the rest unchanged
- ✅ PUT /api/events/:id (admin updates an event) › updates every field at once
- ✅ PUT /api/events/:id (admin updates an event) › keeps booked seats booked when totalSeats changes
- ✅ PUT /api/events/:id (admin updates an event) › refuses to cut totalSeats below the seats already booked (400)
- ✅ PUT /api/events/:id (admin updates an event) › rejects an event code used by another event (409)
- ✅ PUT /api/events/:id (admin updates an event) › allows sending the event's own code unchanged
- ✅ PUT /api/events/:id (admin updates an event) › returns 404 for an event that does not exist
- ✅ PUT /api/events/:id (admin updates an event) › returns 400 for an id that is not a valid event id
- ✅ PUT /api/events/:id: validation › rejects the update with 400 when category is not allowed
- ✅ PUT /api/events/:id: validation › rejects the update with 400 when dateTime is in the past
- ✅ PUT /api/events/:id: validation › rejects the update with 400 when price is negative
- ✅ PUT /api/events/:id: validation › rejects the update with 400 when totalSeats is zero
- ✅ PUT /api/events/:id: validation › rejects the update with 400 when name is blank
- ✅ PUT /api/events/:id: validation › rejects an empty body (nothing to update)
- ✅ PUT /api/events/:id: validation › rejects fields that cannot be set directly, like seatsAvailable
- ✅ PUT /api/events/:id: authorization › does not let a customer update an event (403)
- ✅ PUT /api/events/:id: authorization › does not let a request without a token update an event (401)

### `test/indexes.test.ts`

- ✅ Bookings indexes › has an index on booked_at (newest first) and id for the admin's bookings list
- ✅ Bookings indexes › has an index on user_id and booked_at (newest first) for a customer's bookings
- ✅ Bookings indexes › no longer has the user_id-only index, which the new one replaces
- ✅ Bookings indexes › can read the admin's first page of bookings in order from the index, without sorting
- ✅ Bookings indexes › can find a customer's bookings in order from the index, without sorting
- ✅ Search (trigram) indexes › has the pg_trgm extension installed
- ✅ Search (trigram) indexes › has the trigram index events_name_trgm_idx on events.name
- ✅ Search (trigram) indexes › has the trigram index events_venue_trgm_idx on events.venue
- ✅ Search (trigram) indexes › has the trigram index users_email_trgm_idx on users.email
- ✅ Search (trigram) indexes › can use an index for a contains search on events.name (ILIKE '%text%')
- ✅ Search (trigram) indexes › can use an index for a contains search on events.venue (ILIKE '%text%')
- ✅ Search (trigram) indexes › can use an index for a contains search on users.email (ILIKE '%text%')

### `test/rate-limit.test.ts`

- ✅ customer login: 5 failed attempts per email, 20 per IP, per 15 minutes › blocks an email after 5 wrong passwords, even with the right password (429)
- ✅ customer login: 5 failed attempts per email, 20 per IP, per 15 minutes › gives the same 429 for an email that has no account
- ✅ customer login: 5 failed attempts per email, 20 per IP, per 15 minutes › a successful login clears that email's failed attempts
- ✅ customer login: 5 failed attempts per email, 20 per IP, per 15 minutes › does not count invalid input (400) as a failed attempt
- ✅ customer login: 5 failed attempts per email, 20 per IP, per 15 minutes › blocks an IP after 20 failed logins across different emails
- ✅ admin login has its own counters › blocks an admin email after 5 wrong passwords (429)
- ✅ admin login has its own counters › customer login failures do not block admin login
- ✅ register: 10 sign-ups per IP per hour › refuses the 11th sign-up from the same IP (429)
- ✅ send-code: 1 per minute and 5 per hour per email, 20 per hour per IP › refuses a second code for the same email within a minute (429)
- ✅ send-code: 1 per minute and 5 per hour per email, 20 per hour per IP › refuses a 6th code for the same email within an hour (429)
- ✅ send-code: 1 per minute and 5 per hour per email, 20 per hour per IP › refuses a 21st code from the same IP within an hour (429)
- ✅ verify-code: 5 wrong codes and the code is gone › deletes the code after the 5th wrong guess (429), so even the right code no longer works
- ✅ verify-code: 5 wrong codes and the code is gone › still accepts the right code after a few wrong ones (200)
- ✅ every API route: 100 requests per IP per minute › refuses the 101st request in a minute (429)
- ✅ if Redis is down, requests still go through (fail open) › still lists events and logs customers in

### `test/server-errors.test.ts`

- ✅ a failing database or Redis gives one generic JSON 500 › admin login
- ✅ a failing database or Redis gives one generic JSON 500 › customer login
- ✅ a failing database or Redis gives one generic JSON 500 › register
- ✅ a failing database or Redis gives one generic JSON 500 › send-code
- ✅ a failing database or Redis gives one generic JSON 500 › verify-code
- ✅ a failing database or Redis gives one generic JSON 500 › list events
- ✅ a failing database or Redis gives one generic JSON 500 › search events
- ✅ a failing database or Redis gives one generic JSON 500 › create event
- ✅ a failing database or Redis gives one generic JSON 500 › update event
- ✅ a failing database or Redis gives one generic JSON 500 › delete event
- ✅ a failing database or Redis gives one generic JSON 500 › book tickets
- ✅ a failing database or Redis gives one generic JSON 500 › add seats
- ✅ a failing database or Redis gives one generic JSON 500 › all bookings
- ✅ a failing database or Redis gives one generic JSON 500 › my bookings
- ✅ a failing database or Redis gives one generic JSON 500 › cancel booking
- ✅ a failing database or Redis gives one generic JSON 500 › contact
- ✅ a broken JSON body › gets a JSON 400, not Express's HTML error page
