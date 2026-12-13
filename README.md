# Kata · Event Ticket Booking System

A full-stack event ticket booking system built test-first for the Incubyte TDD kata.

Customers browse upcoming concerts, conferences, sports and theatre events, search and filter them, book tickets and cancel their bookings. Admins use a separate portal to create, edit and delete events, add seats, and see every booking.

| Part | What it is | Tech |
|---|---|---|
| `backend/` | REST API | Node.js, Express 5, TypeScript, PostgreSQL (raw `pg`, no ORM), Redis, JWT, zod |
| `frontend/` | Customer site (single-page app) | React 19, Tailwind CSS 4, React Router, Vite |
| `admin/` | Admin portal (single-page app) | React 19, Tailwind CSS 4, React Router, Vite |

The backend is covered by **272 automated tests (all passing, 95.87% statement coverage)**. See the [test report](#test-report).

## Live demo

| App | Link |
|---|---|
| Customer site | **https://kata-tickets.vercel.app** |
| Admin portal | **https://kata-admin-fawn.vercel.app** |
| API | https://kata-api-rouge.vercel.app (for example [`/api/events`](https://kata-api-rouge.vercel.app/api/events)) |

Demo logins (the same as the local [demo data](#4-create-the-tables-and-add-demo-data)):

| Role | Email | Password | Where |
|---|---|---|---|
| Admin | `admin@kata.test` | `Test@1234` | Admin portal |
| Customer | `ravi@kata.test` | `Test@1234` | Customer site |
| Customer | `priya@kata.test` | `Customer@123` | Customer site |

**Note:** the admin portal is designed to run only inside an organisation's network (see [decision 2](#2-two-separate-react-apps-the-customer-site-and-the-admin-portal)). This demo deploy is public so reviewers can try it, and the demo admin password is public too. A real deployment would keep the admin portal behind a VPN or internal network and use an admin created with `npm run create:admin` and a strong password.

How it is hosted: [Deploy on Vercel](#deploy-on-vercel).

---

## Contents

- [Live demo](#live-demo)
- [Screenshots](#screenshots)
- [Features](#features)
- [Architectural decisions](#architectural-decisions)
- [Run it locally](#run-it-locally)
- [Deploy on Vercel](#deploy-on-vercel)
- [Tests](#tests)
- [Test report](#test-report)
- [API reference](#api-reference)
- [Business rules](#business-rules)
- [Security](#security)
- [Project structure](#project-structure)
- [How it was built (TDD and Git)](#how-it-was-built-tdd-and-git)
- [My AI Usage](#my-ai-usage)

---

## Screenshots

### Customer site

| Home | Upcoming events (logged in) |
|---|---|
| ![Home page](docs/screenshots/customer-home.png) | ![Events page](docs/screenshots/customer-events.png) |

| Booking tickets | My bookings |
|---|---|
| ![Book tickets dialog](docs/screenshots/customer-book.png) | ![My bookings page](docs/screenshots/customer-my-bookings.png) |

| Log in | On a phone |
|---|---|
| ![Login page](docs/screenshots/customer-login.png) | ![Events page on a phone](docs/screenshots/customer-events-mobile.png) |

### Admin portal

| Events | All bookings |
|---|---|
| ![Admin events page](docs/screenshots/admin-events.png) | ![Admin bookings page](docs/screenshots/admin-bookings.png) |

![Admin login](docs/screenshots/admin-login.png)

---

## Features

### Customer site (`frontend/`, http://localhost:5173)

- **Sign up and log in.** The token and the customer's name and email are kept in `sessionStorage`, so closing the tab logs out.
- **Upcoming events**, 9 per page (three full rows of the 3-column grid), each with its category, date, venue, price and how many seats are left.
- **Search and filter** by name, venue and category; "More filters" adds a date range and a price range.
- **Book tickets** from any event: choose how many, see the total, confirm. The button is disabled when the event is sold out or has started.
- **My bookings**: every booking with its status and total, and a **Cancel** button on bookings that can still be cancelled.
- **Contact us**: logged-in customers send a message; a guest can write one and is asked to log in when they press Send, and the message is then sent.
- Responsive layout with a phone menu.

### Admin portal (`admin/`, http://localhost:5174)

- **Separate admin login.** Customers cannot log in here, and there is no admin sign-up.
- **Events**: create, edit and delete events, and **add seats**. Past events can't be edited or given seats, and an event that has bookings can't be deleted.
- **Bookings**: every customer's bookings, newest first, searchable by customer email.

### Backend (`backend/`, http://localhost:5001)

- JWT authentication with two roles, `user` (customer) and `admin`.
- Every request body, query and URL id is validated with zod; invalid input gets a `400` with a message per field.
- Booking takes seats with one conditional `UPDATE` (only if enough seats are left and the event hasn't started), and cancelling locks the booking row, so seats can't be oversold or returned twice when requests arrive at the same moment.
- Redis rate limiting on logins, sign-up, email codes and the whole API.
- CORS: only the sites listed in `CORS_ORIGINS` (the deployed customer site and admin portal) may call the API from a browser.
- Errors never leak details: the client gets a generic message and the error is logged on the server.

## Architectural decisions

### 1. PostgreSQL, because the data is relational and bookings must be concurrency-safe

Users, events and bookings are tightly linked: every booking points to one user and one event, and an event's seats available must always match its bookings. PostgreSQL gives:

- **Relations and integrity in the database itself:** foreign keys, a unique event code, a unique email, and `CHECK` rules (for example, seats can never go below zero). An event that still has bookings can't be deleted.
- **Transactions and safe concurrent updates.** When two people try to buy the last seats at the same moment, only one booking can succeed:
  - A booking takes its seats with one conditional statement: `UPDATE events SET seats_available = seats_available - $tickets WHERE id = $id AND seats_available >= $tickets AND date_time > NOW()`.
  - A cancellation locks the booking row (`SELECT … FOR UPDATE`) inside a transaction, so it can't be cancelled twice or return its seats twice.

### 2. Two separate React apps: the customer site and the admin portal

- **The customer site** (`frontend/`) is the public, internet-facing app. It only offers customer sign-up and customer login.
- **The admin portal** (`admin/`) is a separate app with its own login. It is meant to be served only inside the organisation's network (or a VPN), not on the public internet.

Why keep them apart:

- **Smaller attack surface.** The public site has no admin screens and no admin code, so nobody browsing it can find the admin login or study how the admin pages call the API.
- **Different roles get different logins.** Customers and admins log in through different endpoints (`/api/auth/login`, `/api/auth/admin/login`). Each one only accepts its own role, and the two have separate failed-login counters.
- **They can be deployed separately.** Each app can be built, hosted and locked down on its own.

**Note:** both apps talk to the same backend. In production, the admin API routes should also be reachable only from the internal network, for example with an IP allowlist, a separate internal deployment, or a gateway rule. Without that, they are still protected by the `admin` role check and the login rate limit.

**The live demo is the exception:** the admin portal is public there so reviewers can try it (see [Live demo](#live-demo)).

### 3. Rate limiting with Redis

Several routes must work without a login, so anyone on the internet can call them as often as they like:

- **Without a login:** sign-up, the two logins, the email-code routes, and the event list and search.

Rate limiting answers that, and is keyed both by the client IP and by the email being targeted:

- **Brute-force protection.** After 5 failed logins for one email (or 20 from one IP) in 15 minutes, that email or IP is blocked for the rest of the window. The answer is `429` with `Retry-After`.
- **Abuse protection.** Sign-up and email codes are limited per IP and per email, so nobody can create accounts in bulk or flood someone's inbox. Every `/api` route is limited to 100 requests per IP per minute.
- **Why Redis rather than memory:** the counters must be shared by every copy of the backend. On a serverless host like Vercel, each request may run in a different instance, so an in-memory counter would reset all the time. Redis `INCR` + `EXPIRE` is atomic and expires on its own.
- **Fails open:** if Redis is down, requests are let through and the problem is logged, so a Redis outage doesn't take the whole site down.

This stops one machine from hammering the API, which is the common case. A large distributed denial-of-service attack (DDoS), coming from thousands of IPs, has to be stopped before it reaches the app: by the hosting platform or a CDN or firewall in front of it.

### 4. Server-side pagination

Event lists and the admin's booking list return one page at a time (9 events, or 10 bookings), plus `hasMore` to say whether another page exists. The database does the work (`LIMIT`/`OFFSET`), so:

- **Bounded cost:** a request costs the same whether there are 15 events or 150,000.
- **Bounded responses:** neither the server nor the browser ever handles the whole table.

Search uses the same pagination.

### 5. Where the login token is stored, and how long it lives

- **sessionStorage, not localStorage.** Both sites keep the JWT in `sessionStorage` (the customer site also keeps the customer's name and email there):
  - it is cleared when the tab is closed, so a forgotten login on a shared computer doesn't linger;
  - it isn't shared with other tabs.
  `localStorage` would keep the token on the computer indefinitely.
- **sessionStorage is not a defence against XSS.** If an attacker managed to run script on the page (cross-site scripting), they could read sessionStorage too. Storing the token there only shortens how long a stolen token is useful. The real defences against XSS are:
  - React escaping everything it renders (the code never injects raw HTML);
  - validating all input;
  - in production, a Content-Security-Policy header.
- **Token lifetime.** Tokens expire after 1 day (`JWT_EXPIRES_IN`). Expiry is checked both on the server and in the browser:
  - an expired token is cleared and the user is sent back to the login page;
  - any `401` from the API also logs the user out.
- **No token renewal yet.** There is no refresh token, so after a day the user logs in again. A production version would use:
  - a short-lived access token (around 15 minutes);
  - a refresh token in an `httpOnly`, `Secure`, `SameSite` cookie, which JavaScript can't read;
  - a token version stored with the user, so logging out or a password change can revoke old tokens.

---

## Run it locally

You need **Node.js 22** (20.19 or newer also works), **PostgreSQL 13 or newer** and **Redis 7 or newer**.

### 1. Install Node.js, PostgreSQL and Redis

<details open>
<summary><b>macOS</b> (Homebrew)</summary>

```bash
brew install node postgresql@17 redis
```

```bash
brew services start postgresql@17
```

```bash
brew services start redis
```

If `createdb` or `psql` is "command not found", add PostgreSQL to your PATH and open a new terminal:

```bash
echo 'export PATH="$(brew --prefix postgresql@17)/bin:$PATH"' >> ~/.zshrc
```

</details>

<details>
<summary><b>Ubuntu 24.04</b> (or WSL 2 on Windows)</summary>

```bash
sudo apt update && sudo apt install -y postgresql redis-server curl
```

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

Create a PostgreSQL login for yourself (Ubuntu's PostgreSQL only lets the `postgres` user in by default). This makes `createdb` and `psql` work without a password, and lets the app connect as you:

```bash
sudo -u postgres createuser --superuser "$USER"
```

Then in `backend/.env` (step 3) use URLs with your user name and the local socket, for example `DATABASE_URL=postgresql:///event_booking`.

Ubuntu 22.04 ships Redis 6, which is too old. Use the Docker option below for Redis there.

</details>

<details>
<summary><b>Windows</b></summary>

Redis does not run natively on Windows. The simplest route is **WSL 2**: install it with `wsl --install` in an administrator PowerShell, open the Ubuntu terminal, and follow the Ubuntu steps. Alternatively install Node.js from https://nodejs.org and run PostgreSQL and Redis with Docker (below).

</details>

<details>
<summary><b>Any OS: PostgreSQL and Redis in Docker</b></summary>

```bash
docker run -d --name kata-postgres -e POSTGRES_HOST_AUTH_METHOD=trust -p 5432:5432 postgres:17
```

```bash
docker run -d --name kata-redis -p 6379:6379 redis:7
```

Create the databases inside the container instead of step 3's `createdb` commands:

```bash
docker exec kata-postgres createdb -U postgres event_booking && docker exec kata-postgres createdb -U postgres event_booking_test
```

and in `backend/.env` use `postgresql://postgres@localhost:5432/event_booking` and `postgresql://postgres@localhost:5432/event_booking_test`.

</details>

Check that everything is there:

```bash
node -v && psql --version && redis-cli ping
```

`redis-cli ping` should answer `PONG`.

### 2. Clone the project and install its packages

```bash
git clone https://github.com/TrinayanMahato/kata.git
```

```bash
cd kata
```

```bash
(cd backend && npm install) && (cd frontend && npm install) && (cd admin && npm install)
```

### 3. Configure the backend and create the databases

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and set `JWT_SECRET` to a long random string. This prints one:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The other defaults work for a local Homebrew PostgreSQL and Redis. `RESEND_API_KEY` is optional: it is only used by the email-code endpoints, which neither site uses.

Create the app database and the test database (the tests empty theirs on every run, so it must be separate):

```bash
createdb event_booking && createdb event_booking_test
```

### 4. Create the tables and add demo data

Run these from `backend/`:

```bash
cd backend
```

```bash
npm run db:schema
```

```bash
npm run db:seed
```

The seed adds 1 admin, 2 customers, 15 events (dated from today, including one past and one sold-out event) and 11 bookings. It is safe to run again: anything that already exists is kept.

**Demo logins** (for local use only):

| Role | Email | Password | Where |
|---|---|---|---|
| Admin | `admin@kata.test` | `Test@1234` | Admin portal |
| Customer | `priya@kata.test` | `Customer@123` | Customer site |
| Customer | `ravi@kata.test` | `Test@1234` | Customer site |

To create your own admin (admins can't sign up):

```bash
npm run create:admin -- --name "Your Name" --email you@example.com --password "a-strong-password"
```

`--phone 9876543210` is optional. Customers sign up on the customer site.

### 5. Start the three apps

Use three terminals, starting from the project folder (`kata/`).

**Backend** (API on http://localhost:5001, restarts when code changes):

```bash
cd backend && npm run dev
```

You should see `PostgreSQL connected`, `Redis connected` and `Server running on http://localhost:5001`.

**Customer site** (http://localhost:5173):

```bash
cd frontend && npm run dev
```

**Admin portal** (http://localhost:5174):

```bash
cd admin && npm run dev -- --port 5174
```

Both sites send `/api` requests to the backend through Vite's proxy, so there is no CORS setup. If your backend runs somewhere else, set `BACKEND_URL` (for example in `frontend/.env`) to its address.

### Troubleshooting

| Problem | Fix |
|---|---|
| `Failed to start server: connect ECONNREFUSED ...:5432` | PostgreSQL isn't running: `brew services start postgresql@17` (or `sudo service postgresql start`). |
| `database "event_booking" does not exist` | Run step 3's `createdb` command. |
| `relation "users" does not exist` | Run `npm run db:schema` (and `npm run db:schema:test` for the tests). |
| `Redis error: connect ECONNREFUSED ...:6379` | Redis isn't running: `brew services start redis` (or `sudo service redis-server start`). |
| `JWT_SECRET is not set` | Set it in `backend/.env`. |
| The sites load but show errors fetching events | The backend isn't running on port 5001; check `PORT` in `backend/.env`. |
| "Too many failed attempts" when logging in | Five wrong passwords lock an email for 15 minutes. Wait, or clear the counters: `redis-cli --scan --pattern 'rl:*' \| xargs redis-cli del`. |

---

## Deploy on Vercel

The live demo runs as **three Vercel projects** from the same repository, one per folder:

| Vercel project | Root directory | Preset | Address |
|---|---|---|---|
| `kata-api` | `backend` | Other | https://kata-api-rouge.vercel.app |
| `kata-tickets` | `frontend` | Vite | https://kata-tickets.vercel.app |
| `kata-admin` | `admin` | Vite | https://kata-admin-fawn.vercel.app |

**Backend (`kata-api`).** On Vercel the API runs as one serverless function, `backend/api/index.ts`. `backend/vercel.json` sends every path to it, and Express still sees the original URL. The function does what `server.ts` does locally, without `app.listen`: it connects Redis once per warm instance, then hands each request to the Express app. Each instance keeps a single database connection (`max: 1` in `db.ts`). The preset is **Other**, so Vercel uses this entry point instead of guessing one.

The local PostgreSQL and Redis can't be reached from Vercel, so the backend uses hosted ones, added from the project's **Storage** tab (both free plans, in the same region as the functions):

- **Neon** for PostgreSQL. It sets `DATABASE_URL`.
- **Upstash** for Redis. It sets `REDIS_URL`.

The other environment variables of `kata-api`:

| Variable | Value |
|---|---|
| `JWT_SECRET` | a new long random secret (not the local one) |
| `JWT_EXPIRES_IN` | `1d` |
| `CORS_ORIGINS` | `https://kata-tickets.vercel.app,https://kata-admin-fawn.vercel.app` |

**Customer site and admin portal.** Each has one environment variable, read at build time:

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://kata-api-rouge.vercel.app` (no trailing slash) |

Locally `VITE_API_URL` is empty, so requests go to `/api` and the Vite proxy passes them to the backend. Each app's `vercel.json` serves `index.html` for every path, so opening a link such as `/events` or refreshing a page works.

**Creating the tables and demo data.** `npm run db:seed` creates the tables and adds the demo data, and it is safe to run again. Run it once against the hosted database, either:

- from your machine: `DATABASE_URL="<Neon connection string>" npm run db:seed` in `backend/`, or
- on Vercel, without copying the connection string: set the backend's Build Command to `npm run db:seed`, deploy once, then clear the Build Command again (with a build command set, Vercel expects a `public/` folder and fails the deploy).

**Redeploying.** A change to an environment variable only applies after a new deploy (Deployments → Create Deployment → `main`).

---

## Tests

The backend tests use **Jest** and **Supertest** against a real PostgreSQL test database and Redis (no mocks for the database; only the email provider is mocked, so no real emails are sent).

From `backend/`, once:

```bash
npm run db:schema:test
```

Then:

```bash
npm test
```

With a coverage report:

```bash
npx jest --runInBand --coverage --collectCoverageFrom='src/**/*.ts'
```

The tests use `TEST_DATABASE_URL` and empty its tables before each test, so they never touch the app database. They also clear Redis keys starting with `rl:` (rate-limit counters) between tests.

The two front-ends are checked by their TypeScript build (`npm run build` in `frontend/` and `admin/`) and were tested by hand in the browser.

---

## Test report

**272 of 272 tests passed** in 20 suites (Jest, 13 December 2026). Full report with every test name: [`docs/test-report.md`](docs/test-report.md).

| Suite | Tests | | Suite | Tests |
|---|---:|---|---|---:|
| `auth.test.ts` | 19 | | `events.create.test.ts` | 15 |
| `auth.validation.test.ts` | 26 | | `events.delete.test.ts` | 10 |
| `bookings.all.test.ts` | 12 | | `events.list.test.ts` | 6 |
| `bookings.cancel.test.ts` | 13 | | `events.page-size.test.ts` | 3 |
| `bookings.create.test.ts` | 19 | | `events.pagination.test.ts` | 11 |
| `bookings.email-filter.test.ts` | 11 | | `events.search.test.ts` | 20 |
| `bookings.me.test.ts` | 8 | | `events.update.test.ts` | 17 |
| `contact.test.ts` | 17 | | `indexes.test.ts` | 12 |
| `cors.test.ts` | 7 | | `rate-limit.test.ts` | 15 |
| `events.addSeats.test.ts` | 14 | | `server-errors.test.ts` | 17 |
| | | | **Total** | **272** |

```
Test Suites: 20 passed, 20 total
Tests:       272 passed, 272 total

Coverage summary
Statements   : 95.87% ( 650/678 )
Branches     : 89.52% ( 188/210 )
Functions    : 93.47% ( 43/46 )
Lines        : 96.32% ( 602/625 )
```

---

## API reference

All routes are under `/api`. Send JSON bodies with `Content-Type: application/json`, and send the token as `Authorization: Bearer <token>` on protected routes.

### Auth

| Method | Path | Who | Body | Notes |
|---|---|---|---|---|
| POST | `/api/auth/register` | anyone | `{ name, email, phone, password }` | Creates a customer. Returns `201 { token, user: { id, name, email } }`. |
| POST | `/api/auth/login` | customers | `{ email, password }` | Returns `{ token, user: { id, name, email } }`. |
| POST | `/api/auth/admin/login` | admins | `{ email, password }` | Returns `{ token }`. |
| POST | `/api/auth/send-code` | anyone | `{ email }` | Emails a 6-digit verification code (Resend). Not used by the sites. |
| POST | `/api/auth/verify-code` | anyone | `{ email, code }` | Checks the code. Not used by the sites. |

### Events

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/events?page=1` | anyone | Upcoming events, soonest first, 9 per page. |
| GET | `/api/events/search` | anyone | Query: `name`, `venue`, `category`, `dateFrom`, `dateTo` (dates), `minPrice`, `maxPrice`, `page`. |
| POST | `/api/events` | admin | Body: `{ eventCode, name, venue, category, dateTime, price, totalSeats }`. `category` is one of `concert`, `conference`, `sports`, `theatre`. |
| PUT | `/api/events/:id` | admin | Same fields as create; send the ones to change. |
| DELETE | `/api/events/:id` | admin | Deletes the event; `409` if it has bookings. |
| POST | `/api/events/:id/add-seats` | admin | Body: `{ seats: 50 }`. |

### Bookings

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/api/events/:id/book` | customer | Body: `{ tickets: 2 }`. |
| GET | `/api/bookings/me` | customer | The logged-in customer's bookings. |
| POST | `/api/bookings/:id/cancel` | customer (owner) | Cancels the booking and returns its seats. |
| GET | `/api/bookings?email=priya&page=1` | admin | Every booking, newest first; `email` filters by customer email. |

### Contact

| Method | Path | Who | Body |
|---|---|---|---|
| POST | `/api/contact` | customer | `{ user_id, name, email, message }` (`user_id` must be the logged-in customer). |

### Responses

| Status | Meaning |
|---|---|
| `400` | Invalid input: `{ message: "Validation failed", errors: { field: ["reason"] } }`, or a broken rule with a clear message. |
| `401` | Missing, invalid or expired token, or wrong email or password. |
| `403` | Logged in, but the wrong role or not the owner. |
| `404` | The event or booking doesn't exist. |
| `409` | Conflict: an email or event code that already exists, more tickets than seats left, a booking already cancelled, or deleting an event that has bookings. |
| `429` | Rate limited; the `Retry-After` header says how many seconds to wait. |
| `500` | `{ message: "Server error. Please try again." }`; details are only logged on the server. |

---

## Business rules

All of these are enforced by the backend and covered by tests:

- **Unique event code.** Creating or updating an event with a code that already exists is rejected with a clear error.
- **Ticket count.** Must be a whole number from 1 up to the seats available; otherwise the booking is rejected and seats don't change.
- **No past events.** An event that has already started can't be booked.
- **Booking record.** Each booking stores the customer, the event, the tickets, the unit price at the time of booking, the total (unit price × tickets), when it was booked and its status (`confirmed` or `cancelled`).
- **Cancellation.** Only the customer who made the booking can cancel it, only before the event starts, and only once. Cancelling returns its tickets to the seats available.
- **Seats stay correct when requests race.** A booking only takes seats if they are still there at that moment (one conditional `UPDATE`), and a cancellation locks the booking first, so it can't return the seats twice.

---

## Security

- **Passwords** are hashed with bcrypt; they are never returned or logged.
- **JWT** tokens carry the user id and role; admin routes need the `admin` role, customer routes the `user` role.
- **Validation** with zod on every body, query and id; booking, contact and event-update bodies also reject unknown fields.
- **Generic errors.** Every handler catches its own errors and answers `500 "Server error. Please try again."`, so database or stack details never reach the client. Login answers the same `401` whether the email exists or not.
- **CORS.** The API sends `Access-Control-Allow-Origin` only to the sites listed in `CORS_ORIGINS`, so other websites can't call it from a visitor's browser. Locally it is empty, because the Vite proxy makes the browser see a single site.
- **Rate limiting** with Redis (fixed window: `INCR` + `EXPIRE`), keyed by the email being targeted and by the client IP:

  | Route | Limit |
  |---|---|
  | Customer login, admin login (separately) | 5 failed attempts per email and 20 per IP in 15 minutes |
  | Register | 10 per IP per hour |
  | Send code | 1 per minute and 5 per hour per email; 20 per hour per IP |
  | Verify code | the 5th wrong code deletes the code |
  | Every `/api` route | 100 per IP per minute |

  If Redis is down, requests are let through and the problem is logged, so an outage doesn't lock everyone out.

---

## Project structure

```
kata/
├── backend/
│   ├── src/
│   │   ├── app.ts              Express app: middleware, routes, safety-net error handler
│   │   ├── server.ts           Connects to PostgreSQL and Redis, then listens
│   │   ├── controllers/        Request handlers (auth, events, bookings, contact, verification)
│   │   ├── routes/             URL → middleware → controller
│   │   ├── middleware/         auth (JWT + roles), rateLimit
│   │   ├── models/             Table definitions and row types
│   │   ├── validators/         zod schemas
│   │   ├── utils/              db pool, Redis client, JWT, failed-login counters
│   │   └── scripts/            db:schema, db:seed, create:admin
│   ├── api/index.ts            Vercel entry point: connects Redis, hands each request to the app
│   ├── test/                   Jest + Supertest suites
│   ├── vercel.json             Sends every path to api/index.ts on Vercel
│   └── .env.example
├── frontend/                   Customer site (React + Tailwind)
│   ├── src/ (pages, components, auth, api, lib)
│   └── vercel.json             Serves index.html for every page, so links and refreshes work
├── admin/                      Admin portal (React + Tailwind)
│   ├── src/ (pages, components, auth, api, lib)
│   └── vercel.json             Same page fallback as the customer site
├── docs/                       Test report and screenshots
└── prompts/                    AI chat history (see My AI Usage)
```

---

## How it was built (TDD and Git)

**Red → green.** Every backend feature started with a commit that adds only the tests, which fail (`test: … (red)`), followed by a commit with the code that makes them pass (`feat: … (green)`), plus a refactor commit where it helped. See the pairs with:

```bash
git log --oneline --grep="(red)" --grep="(green)"
```

**Branches.** Long-lived `backend`, `frontend` and `admin` branches; each feature is a branch off one of them, merged back with `--no-ff` so the feature stays visible in the history, and the app branch is then merged into `main`. For a feature that touches the backend and a site, the backend part reaches `main` first.

**AI co-authorship.** Every commit written with AI help ends with a `Co-Authored-By` trailer.

---

## My AI Usage

### Tools

- **Claude Code** (Anthropic), running the **Claude Opus 5.5** model, in the Claude desktop app. It could read and edit the repository, run commands (tests, builds, `git`), and use a built-in browser to check the running sites.

The full, unedited chat history is in the [`prompts/`](prompts/) folder.

### How I used it

I planned the work and decided what to build, in what order and how; the AI wrote the code. I discussed some architectural choices with it, but I used it as a tool, not as the one making the decisions.

- **Database design first.** I always start with the database schema, then build the API on top of it, and I followed the same order here. I talked through the database with it (I picked MongoDB at first, then switched to PostgreSQL because bookings, users and events are relational) and designed the tables: users, events and bookings, with their keys, unique fields and `CHECK` rules.
- **Then the API, one feature at a time.** Once the schema was settled, I decided the route list and the order to build it in, and the branch workflow. Each feature followed the steps below.
- **Writing the tests first.** For each backend feature I described the behaviour and the business rules, had it write the failing test file, checked that the tests failed for the right reason, and committed them as the red step.
- **Implementing to green.** It then wrote the controller, validator and route code until the tests passed, and I reviewed the diff before committing.
- **Security work driven by my questions.** I asked whether every route was validated and authorised, which led to zod on the auth routes; I proposed returning a generic error from every handler instead of letting Express show its own error page; and I proposed Redis rate limiting keyed by IP, which we refined into counting by the targeted email as well as by IP, with different limits per route.
- **Front-end.** It built the React + Tailwind pages and components from my descriptions (for example: keep the token and the user's details in `sessionStorage`; on Contact us, let a guest write the message and only ask them to log in when they press Send), and I asked for changes to colours and layout after looking at them.
- **Checking the real app.** After changes it ran the dev servers and checked flows in the browser and with direct API requests (wrong passwords, forged tokens, malformed JSON), not only the unit tests.
- **Chores.** Commit messages, setup scripts (`db:seed`, `create:admin`), the test report, the screenshots and this README.

### Reflection

- **I strategised, it typed.** The plan was mine: start from the database schema, then the API, then the two front-ends, with the tests first for every backend feature. The AI saved me time writing the code, but it worked from my instructions and built only what I asked for.
- **Faster, but only with clear instructions.** The quality of the result depended on how precisely I described the behaviour. When I stated the rules up front (status codes, who may do what), the red tests were right the first time; vague requests needed more rounds.
- **TDD kept it honest.** Because the tests came first and had to fail before any code existed, I could check what the AI wrote instead of trusting it, and a full test run after each change caught side effects, such as a new table that broke every other test suite's clean-up.
- **Architecture discussed, decisions mine.** I discussed architectural questions with it, and it suggested options and trade-offs (rate-limit numbers, where to store the token). Choices such as the database, the token storage, the generic errors and the branch workflow were mine.
- **Review is still my job.** I read diffs before committing and checked the app in the browser, because code that compiles and passes its tests can still do the wrong thing for a user, such as a login that sent people to the wrong page afterwards.
