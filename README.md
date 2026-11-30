# Roadside AAA — Fast Roadside Assistance

Roadside AAA is a production-grade full-stack roadside vehicle assistance and mechanic dispatch platform. Built with a modern Next.js 15 App Router frontend, real-time Socket.IO event processing, role-based dashboards, and a hardened Express/MongoDB REST API with JWT authentication.

---

## Overview

Roadside AAA connects stranded motorists with verified nearby mechanics in minutes. The platform supports instant emergency booking, live GPS route tracking, automated mechanic dispatching, transparent invoice estimates, and partner verification management.

---

## Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, Lucide Icons, React Hook Form, Zod, TanStack React Query, Axios, Socket.IO Client.
- **Backend**: Node.js, Express, TypeScript, Socket.IO Server, MongoDB (Mongoose 9), JWT (Access & Refresh Tokens), Bcryptjs, Helmet, CORS, Express Rate Limit.
- **Deployment**: Vercel (Frontend), Render (Backend HTTP & WebSocket API), MongoDB Atlas (Database).

---

## User Roles & Capabilities

### 1. Customer
- Save and manage multiple vehicles (Car, Bike, SUV, EV).
- Request emergency roadside assistance with live geolocation detection.
- Browse nearby top-rated verified mechanics.
- Track mechanic arrival live with real-time status updates and interactive route maps.
- Contact mechanic via call/chat, preview transparent line-item estimates, and leave service reviews.

### 2. Mechanic
- Toggle Online 🟢 / Offline 🔴 availability status.
- Receive instant real-time audio/visual job dispatch alerts for nearby breakdowns.
- Accept or reject incoming service requests.
- Stream live GPS location to customer during active jobs.
- Progress job through workflow stages (**Accepted** → **On The Way** → **Arrived** → **Repair Started** → **Completed**).
- Track daily earnings, job count, and customer ratings.

### 3. Admin
- Platform-wide operational dashboard with live KPI counters (Users, Active Mechanics, Live Requests, Revenue, Completion Rate).
- Revenue and service analytics.
- User and mechanic profile management.
- Partner verification queue (Approve/Reject mechanic licenses & identity documents).
- Platform complaints and dispute resolution management.

---

## Architecture & Real-Time Tracking

```
[ Customer Web Client ] <---> [ Socket.IO WebSockets / REST API ] <---> [ Express Backend ]
                                      │                                         │
                                      ▼                                         ▼
                             [ Booking Rooms ]                          [ MongoDB Database ]
```

### Real-Time Socket.IO Channels:
- `user:<userId>` — Personal notification stream for status updates and system alerts.
- `mechanics` — Dispatch room broadcasting new emergency requests to online mechanics.
- `booking:<bookingId>` — Private tracking channel for customer and assigned mechanic.
  - Events: `status_update`, `mechanic_location`, `joined_booking`.

---

## Installation & Setup

### Prerequisites
- Node.js >= 20.11.0
- npm >= 10.0.0
- MongoDB instance (local or MongoDB Atlas)

### 1. Install Dependencies
```bash
npm ci
```

### 2. Environment Variables

Create `.env` in `backend/`:
```bash
copy backend\.env.example backend\.env
```

Create `.env.local` in `frontend/`:
```bash
copy frontend\.env.example frontend\.env.local
```

#### Environment Variables Reference

##### Backend (`backend/.env`):
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/roadside-aaa
JWT_SECRET=your-32-character-secret-key-here
JWT_REFRESH_SECRET=your-32-character-refresh-secret-here
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:3000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=1000
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=20
OTP_HASH_SECRET=replace-with-a-random-secret-at-least-32-characters
OTP_REQUEST_RATE_LIMIT_WINDOW_MS=900000
OTP_REQUEST_RATE_LIMIT_MAX=5
OTP_VERIFY_RATE_LIMIT_WINDOW_MS=900000
OTP_VERIFY_RATE_LIMIT_MAX=15
SMS_PROVIDER=disabled
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM_NUMBER=
```

OTP registration is disabled until a real SMS provider is configured. For local SMS testing, set `SMS_PROVIDER=twilio`, fill in the Twilio values, and use a unique secret generated with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` for `OTP_HASH_SECRET`. Never use test credentials or a mock SMS provider in production.
Before starting the backend against a database for the first time, run `npm --prefix backend run build` followed by `npm --prefix backend run migrate:auth-schema`.

##### Frontend (`frontend/.env.local`):
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

---

## Seed Database & Demo Credentials

To seed initial services, sample vehicles, mechanics, and active demo bookings:

```bash
npm run seed
```

The seed script deletes existing application data and creates demo accounts. Use it only with a disposable development database; it refuses to run when `NODE_ENV=production`.

### Seeded Demo Accounts:

These credentials are for local development only. Do not use them in a deployed environment.

| Role | Email | Password | Description |
| :--- | :--- | :--- | :--- |
| **Customer** | `customer@roadsideaaa.com` | `Passw0rd!` | Priya Sharma (Saved SUV) |
| **Mechanic** | `mechanic@roadsideaaa.com` | `Passw0rd!` | Arjun Mehta (Verified Partner) |
| **Admin** | `admin@roadsideaaa.com` | `Passw0rd!` | Platform Administrator |

---

## Running the Application

### Start Backend Service:
```bash
npm run dev:backend
```
Backend runs on `http://localhost:5000`.

### Start Frontend Application:
```bash
npm run dev:frontend
```
Frontend opens on `http://localhost:3000`.

---

## API Overview

### Authentication (`/api/auth`)
- `POST /api/auth/otp/request` — Send a six-digit registration OTP by SMS
- `POST /api/auth/otp/verify` — Verify the OTP and receive a one-time registration token
- `POST /api/auth/register` — Create a customer/mechanic account using the verified registration token
- `POST /api/auth/login` — Login by verified mobile number or an existing email address; receive JWT access & refresh tokens
- `POST /api/auth/refresh` — Refresh access token
- `GET /api/auth/profile` — Get logged-in user profile

### Vehicles (`/api/vehicles`)
- `GET /api/vehicles` — List user's saved vehicles
- `POST /api/vehicles` — Add new vehicle
- `PUT /api/vehicles/:id` — Update vehicle details
- `DELETE /api/vehicles/:id` — Delete vehicle

### Booking & Tracking (`/api/booking`)
- `POST /api/booking` — Create roadside assistance request
- `GET /api/booking/history` — Get booking history for current role
- `GET /api/booking/:id` — Get single booking tracking details
- `PUT /api/booking/:id/status` — Apply a role-authorized booking status transition
- `POST /api/booking/:id/reject` — Reject an available request as a verified mechanic

### Mechanics (`/api/mechanics`)
- `GET /api/mechanics` — List nearby verified mechanics (with GeoJSON `$near` sorting)
- `GET /api/mechanics/me` — Get mechanic partner profile
- `PUT /api/mechanics/status` — Toggle online/offline availability
- `PUT /api/mechanics/location` — Broadcast current GPS location

### Admin Management (`/api/admin`)
- `GET /api/admin/dashboard` — Platform KPIs & metrics
- `GET /api/admin/analytics` — Revenue and booking status breakdown
- `GET /api/admin/verification-requests` — List mechanics awaiting review
- `PUT /api/admin/verify-mechanic/:id` — Approve or reject mechanic verification

Protected API requests check the account's current database status and role as well as the JWT. Customers can only cancel their own unassigned requests; mechanics must be verified to go online, view open requests, accept or reject them, and can only advance jobs assigned to them. Open requests conceal customer contact and vehicle details until accepted. Admin routes require an admin account; public registration only creates customer or mechanic accounts.

---

## Deployment Configuration

### 1. Create the database (MongoDB Atlas)
Create a database user and database, then configure network access so Render can connect. Use a strong database password; URL-encode special characters in it when building `MONGO_URI`.

### 2. Deploy the frontend (Vercel)
Import the repository into Vercel with the root directory set to `frontend` and the **Next.js** framework preset. Deploy once to get the final frontend URL; API requests will not work until the backend is deployed.

### 3. Deploy the API (Render)
Create a Blueprint deployment from the repository using `render.yaml`. When prompted, provide:

- `CLIENT_ORIGIN`: the exact Vercel origin, such as `https://your-project.vercel.app` (no trailing slash)
- `MONGO_URI`: the MongoDB Atlas connection string
- `JWT_SECRET` and `JWT_REFRESH_SECRET`: separate, random secrets of at least 32 characters; production startup rejects missing or identical secrets
- `OTP_HASH_SECRET`: a separate random secret of at least 32 characters
- `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`: Twilio account credentials and an SMS-enabled E.164 sender number

Set the Twilio values as Render environment secrets; do not put credentials in the repository or Vercel. Render supplies `PORT` automatically. The backend requires SMS configuration, explicit `MONGO_URI`, and an HTTPS `CLIENT_ORIGIN` in production. After the first deployment, open the Render Shell for the backend service and run `npm run migrate:auth-schema` from its `backend` directory. This one-time migration preserves existing users, converts the unique email index to sparse (so new accounts can omit email), and installs the unique verified-phone index. Complete it before accepting registrations. Then verify `https://<your-api>.onrender.com/health` returns an `ok` status.

### 4. Connect and redeploy the frontend
In Vercel, set `NEXT_PUBLIC_API_URL` to `https://<your-api>.onrender.com/api`, then redeploy. The frontend uses this API URL for both REST and Socket.IO connections.

### OTP integration test
With a local MongoDB instance, run the API build and OTP integration test from the repository root:

```powershell
npm --prefix backend run build
$env:TEST_MONGO_URI = "mongodb://127.0.0.1:27017/roadside-aaa-otp-test"
npm --prefix backend run test:auth-otp
```

The test refuses to run against any database other than `roadside-aaa-otp-test`, intercepts the Twilio HTTP request, and clears test records. It covers OTP delivery and verification rules, duplicate numbers, both registration roles, mobile and legacy email login, role-protected endpoints, admin mechanic verification, booking authorization, and persisted mechanic rejections; it does not send real SMS.

---

## License

MIT License — Roadside AAA Team.
