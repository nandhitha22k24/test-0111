# Rideshare Campus

A starter campus rideshare app with a static HTML/CSS/JavaScript frontend, an Express API, and MongoDB persistence through Mongoose.

## Requirements

- Node.js 20 or newer
- MongoDB running locally, or a MongoDB connection string

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `MONGODB_URI` to your MongoDB connection string.
3. Start the development server with `npm run dev`.
4. Open [http://localhost:3000](http://localhost:3000).

Use `npm start` to run without the development file watcher.

## API

- `GET /api/rides` — list rides, soonest first
- `POST /api/rides` — create a ride (`origin`, `destination`, `departureAt`, `seatsAvailable`)
- `GET /api/health` — check server and database availability

## Project layout

```text
backend/
  config/       MongoDB connection
  controllers/  Ride request handlers
  models/       Mongoose schemas
  routes/       Express API routes
  server.js     App setup and startup
frontend/
  css/          Stylesheets
  js/           Browser JavaScript
  index.html    Main page
public/
  assets/       Static assets
```
