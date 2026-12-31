# RideShare Campus

> **Share Ride. Save Cost. Go Together.**

A modern, responsive college campus carpooling web application built with **HTML, CSS, JavaScript, Node.js, Express.js, and MongoDB**.

## Features & Security

- **Landing Page (`/`)**: Modern navy-blue, white, and light-blue interface with college campus background, white/navy electric car showcase, RideShare Campus logo, tagline, **Carpool Smart**, **Save Fuel**, **Go Green**, and Login/Register navigation.
- **Student Registration (`/register`)**: Full Name, College Email (restricted to authorized academic domains), unique Student ID, Password (with strength meter & rules checklist), Confirm Password, independent visibility toggles, and `bcryptjs` hashing (12 rounds).
- **Login (`/login`)**: College Email & Password validation, visibility toggle, Continue with Google (when `GOOGLE_CLIENT_ID` is set), and brute-force account lockout after repeated failed attempts (`423 Locked`).
- **Session & Token Management**:
  - Signed JWTs (`HS256`) with unique `jti` backed by a MongoDB `Session` collection (auto-cleaned with a TTL index).
  - Delivered via **`HttpOnly`, `SameSite=Lax` cookie (`rs_token`)** and `Authorization: Bearer <token>` support.
  - Real server-side revocation on **`/api/auth/logout`**, **`/api/auth/logout-all`**, token rotation on **`/api/auth/refresh`**, and session invalidation on password change.
- **Protected Routes & Hardening**:
  - `/dashboard`, `/api/auth/me`, `/api/auth/sessions`, `/api/auth/refresh`, `/api/auth/logout-all`, `PUT /api/auth/password`, `GET /api/rides/mine`, `POST /api/rides`, and `DELETE /api/rides/:id` (owner/admin only).
  - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and auth rate limiting (`429 Too Many Requests`).
  - Centralized typed error handling (`AppError`, Mongoose validation/cast/duplicate key, JWT expired/invalid, malformed JSON).

## Setup

1. Install dependencies:
   ```bash
   cd rideshare-campus
   npm install
   ```
2. Configure `.env` (copy from `.env.example`):
   - `MONGODB_URI` — local MongoDB or MongoDB Atlas URI
   - `JWT_SECRET` — strong random secret (32+ chars required in production)
   - `ALLOWED_EMAIL_DOMAINS` — default `edu,ac.in,edu.in,ac.uk,edu.au` (or set exact college domain)
   - Optional: `GOOGLE_CLIENT_ID` — enables live Google Identity Services sign-in
3. Start the server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & MongoDB health check |
| `GET` | `/api/auth/config` | Public | Google Sign-In & authorized domain config |
| `POST` | `/api/auth/register` | Public | Register verified student account |
| `POST` | `/api/auth/login` | Public | Log in & create session cookie + JWT |
| `POST` | `/api/auth/google` | Public | Verify Google ID token & create session |
| `POST` | `/api/auth/logout` | Public | Revoke current session & clear cookie |
| `GET` | `/api/auth/me` | Protected | Current authenticated user & session info |
| `GET` | `/api/auth/sessions` | Protected | List active sessions |
| `POST` | `/api/auth/refresh` | Protected | Rotate session token |
| `POST` | `/api/auth/logout-all` | Protected | Revoke all active sessions |
| `PUT` | `/api/auth/password` | Protected | Change password & revoke other sessions |
| `GET` | `/api/rides` | Public | List upcoming campus rides |
| `GET` | `/api/rides/mine` | Protected | List rides posted by current user |
| `POST` | `/api/rides` | Protected | Post a new ride |
| `DELETE` | `/api/rides/:id` | Protected | Delete own ride (or admin) |
