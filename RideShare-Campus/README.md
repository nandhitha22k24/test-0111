# RideShare Campus

RideShare Campus is a student-to-student ride sharing web application built with HTML, CSS, JavaScript, Node.js, Express.js, and MongoDB.

## Features
- Student registration and login (JWT auth)
- Post rides with origin, destination, time, seats, and price
- Browse and search available rides
- Book seats and manage bookings
- Dashboard for "my bookings" and "my offered rides"

## Project Structure
```text
RideShare-Campus/
  backend/
    config/           # DB connection
    controllers/      # Request handlers
    middleware/       # Auth middleware
    models/           # Mongoose models (User, Ride, Booking)
    routes/           # Express routes
    .env.example
    package.json
    server.js
  frontend/
    css/              # Styles
    js/               # Client-side logic (api, main, auth, dashboard)
    assets/           # Static assets
    pages/            # Login, register, dashboard pages
    index.html        # Landing page
```

## Setup
1. Install dependencies:
   ```bash
   cd "RideShare-Campus/backend"
   npm install
   ```
2. Create your environment file:
   ```bash
   Copy-Item .env.example .env
   ```
   Then edit `.env` and set `MONGO_URI` and `JWT_SECRET`.
3. Make sure MongoDB is running locally (or point `MONGO_URI` to Atlas).
4. Start the server:
   ```bash
   npm run dev
   ```
5. Open http://localhost:5000

## API (summary)
- `POST /api/auth/register` - register
- `POST /api/auth/login` - login
- `GET /api/auth/me` - current user (auth)
- `GET /api/rides` - list/search rides (`origin`, `destination`, `date`)
- `POST /api/rides` - create ride (auth)
- `GET /api/rides/mine` - my rides (auth)
- `PUT /api/rides/:id` / `DELETE /api/rides/:id` - manage ride (owner)
- `POST /api/bookings` - book a ride (auth)
- `GET /api/bookings/mine` - my bookings (auth)
- `PATCH /api/bookings/:id/cancel` - cancel booking (auth)

## Notes
- The backend serves the frontend statically, so a single `npm run dev` runs the whole app.
- Default Mongo URI: `mongodb://127.0.0.1:27017/rideshare_campus`.  
