# RideShare Campus

> **Share Ride. Save Cost. Go Together.**

A modern, responsive college campus carpooling web application built with **HTML, CSS, JavaScript, Node.js, Express.js, and MongoDB**.

## Features

- **Landing Page (`/`)**: Modern navy-blue, white, and light-blue interface featuring a college campus background, pearl-white electric car showcase, RideShare Campus logo, tagline, three core pillars (**Carpool Smart**, **Save Fuel**, **Go Green**), and Login/Register navigation.
- **Login Page (`/login`)**: Split-panel card with **College Email ID**, **Password**, password visibility toggle, inline validation, **Login** button connected to MongoDB/Express JWT auth, and **Continue with Google** button.
- **Register Page (`/register`)**: Student registration with **Full Name**, **College Email** (restricted to authorized academic domains), **Student ID** (unique), **Password** (with strength meter & rules checklist), **Confirm Password**, independent visibility toggles, and `bcryptjs` hashing before MongoDB storage.
- **Campus Rides Board (`/dashboard`)**: View upcoming rides and post new campus rides persisted in MongoDB.

## Requirements

- Node.js 20 or newer
- MongoDB running locally, or a MongoDB Atlas connection string

## Setup

1. Navigate to the project directory:
   ```bash
   cd rideshare-campus
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and configure:
   - `MONGODB_URI` (e.g., `mongodb://127.0.0.1:27017/rideshare-campus`)
   - `JWT_SECRET` (a strong random secret string)
   - Optional: `ALLOWED_EMAIL_DOMAINS` (comma-separated college domains, e.g., `college.edu,university.ac.in`)
   - Optional: `GOOGLE_CLIENT_ID` (to enable live Google Identity Services sign-in)
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open [http://localhost:3000](http://localhost:3000).

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Check API & MongoDB status |
| `GET` | `/api/auth/config` | Fetch Google Sign-In and email domain configuration |
| `POST` | `/api/auth/register` | Register a new campus account |
| `POST` | `/api/auth/login` | Log in with College Email ID & Password |
| `POST` | `/api/auth/google` | Verify Google ID token & issue JWT |
| `GET` | `/api/auth/me` | Fetch current authenticated user (`Bearer` token) |
| `POST` | `/api/auth/logout` | Log out session |
| `GET` | `/api/rides` | List upcoming campus rides |
| `POST` | `/api/rides` | Post a new campus ride |

## Project Structure

```text
rideshare-campus/
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── backend/
│   ├── server.js
│   ├── config/
│   │   ├── db.js
│   │   └── env.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── errorHandler.js
│   ├── models/
│   │   ├── Ride.js
│   │   └── User.js
│   ├── controllers/
│   │   ├── authController.js
│   │   └── rideController.js
│   └── routes/
│       ├── authRoutes.js
│       └── rideRoutes.js
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── dashboard.html
│   ├── css/
│   │   ├── styles.css
│   │   ├── landing.css
│   │   ├── auth.css
│   │   └── dashboard.css
│   └── js/
│       ├── api.js
│       ├── landing.js
│       ├── login.js
│       ├── register.js
│       └── dashboard.js
└── public/
    └── assets/
        ├── logo.svg
        ├── campus-bg.jpg
        └── campus-car.jpg
```
