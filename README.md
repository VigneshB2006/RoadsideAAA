# Roadside AAA — Fast Roadside Assistance

Roadside AAA is a production-grade full-stack roadside vehicle assistance and mechanic dispatch platform. Built with a modern Next.js 15 App Router frontend, real-time Socket.IO event processing, role-based dashboards, and a hardened Express/MongoDB REST API with JWT authentication.

---

## Overview

Roadside AAA connects stranded motorists with verified nearby mechanics. Customers submit vehicle, fault, phone, and location details; online mechanics receive nearby orders, review a server-calculated approximate distance and assistance amount, and accept or reject. Assigned jobs support private location updates and status tracking.

---

## Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, Lucide Icons, React Hook Form, Zod, TanStack React Query, Axios, Socket.IO Client.
- **Backend**: Node.js, Express, TypeScript, Socket.IO Server, MongoDB (Mongoose 9), JWT (Access & Refresh Tokens), Bcryptjs, Helmet, CORS, Express Rate Limit.
- **Deployment**: Vercel (Frontend), Render (Backend HTTP & WebSocket API), MongoDB Atlas (Database).

---

## User Roles & Capabilities

### 1. Customer
- Save and manage multiple vehicles (Car, Bike, SUV, EV).
- Request roadside help with vehicle and fault details, a manually entered address, and optional GPS coordinates.
- View the booking time, current status, and booking history without an estimated amount.
- View the assigned mechanic's name, phone number, latest shared location, and booking progress.

### 2. Mechanic
- Toggle Online 🟢 / Offline 🔴 availability status.
- Receive instant real-time audio/visual job dispatch alerts for nearby breakdowns.
- Accept or reject incoming service requests.
- Share GPS location while online and during assigned active jobs.
- Progress work through **Mechanic accepted** → **Mechanic travelling** → **Mechanic arrived** → **Work in progress** → **Booking completed**.
- Review completed jobs, approximate earnings, and payment status.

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
- `user:<userId>` — Private status and location updates for that customer or assigned mechanic; new-order notifications go only to verified online mechanics within the dispatch radius.
- `booking:<bookingId>` — Authorized status subscription. Status broadcasts to this room contain only the booking ID and status; private customer/mechanic rooms receive permitted booking details.
  - Events: `status_update`, `mechanic_location`, `new_booking`, `joined_booking`.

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
ASSISTANCE_BASE_FEE=300
ASSISTANCE_PER_KM_RATE=40
DISPATCH_RADIUS_KM=50
```

The base fee, per-kilometre rate, and dispatch radius are configurable. The backend calculates a mechanic's approximate order amount only when both the customer coordinates and a recent mechanic GPS location are available. The customer never receives that estimate, and no payment is charged automatically.

Registration and login use a mobile number with country code and password. Authentication does not require OTP, Twilio, or any SMS configuration. The auth-index migration is a manual, explicitly invoked operation; it changes indexes only and preserves existing user records.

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

| Role | Mobile number | Password | Description |
| :--- | :--- | :--- | :--- |
| **Customer** | `+919876543210` | `Passw0rd!` | Priya Sharma (Saved SUV) |
| **Mechanic** | `+919812345678` | `Passw0rd!` | Arjun Mehta (Verified Partner) |
| **Admin** | `+910000000001` | `Passw0rd!` | Platform Administrator |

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
- `POST /api/auth/register` — Create a customer/mechanic account with name, mobile number, password, and role
- `POST /api/auth/login` — Login with mobile number and password; receive JWT access & refresh tokens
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
- `PUT /api/booking/:id/status` — Apply a role-authorized booking status transition; mechanic completion requires `finalServiceAmount`
- `POST /api/booking/:id/reject` — Reject an available request as a verified mechanic

### Mechanics (`/api/mechanics`)
- `GET /api/mechanics` — List nearby verified mechanics (with GeoJSON `$near` sorting)
- `GET /api/mechanics/me` — Get mechanic partner profile
- `GET /api/mechanics/earnings` — Get completed jobs, recorded earnings, booking dates, and payment statuses
- `PUT /api/mechanics/status` — Toggle online/offline availability
- `PUT /api/mechanics/location` — Broadcast current GPS location

### Admin Management (`/api/admin`)
- `GET /api/admin/dashboard` — Platform KPIs & metrics
- `GET /api/admin/analytics` — Revenue and booking status breakdown
- `GET /api/admin/verification-requests` — List mechanics awaiting review
- `PUT /api/admin/verify-mechanic/:id` — Approve or reject mechanic verification

Protected API requests check the account's current database status and role as well as the JWT. Customers can only view their own bookings and cancel their own unassigned requests. Mechanics must be verified and online to receive or act on nearby open orders, and only the assigned mechanic can advance an accepted booking. Open orders omit customer contact details; customer and mechanic GPS coordinates are never fabricated, and stale mechanic coordinates do not produce a distance or estimate. Booking status changes are stored in booking history. Admin routes require an admin account; public registration only creates customer or mechanic accounts.

Pre-acceptance distance and assistance amounts are approximate backend calculations shown only to mechanics reviewing available orders. On completion, the assigned mechanic records the actual final service amount; earnings use that amount without commission. It is not auto-charged, and customer booking responses do not expose either approximate or final amounts.

---

## Deployment Configuration

### 1. Create the database (MongoDB Atlas)
Create a database user and database, then configure network access so Render can connect. Use a strong database password; URL-encode special characters in it when building `MONGO_URI`. Include the exact database name in the URI path. If the path is omitted, MongoDB selects the `test` database by default; do not change the path until you have confirmed which database contains the existing application records.

### 2. Deploy the frontend (Vercel)
Import the repository into Vercel with the root directory set to `frontend` and the **Next.js** framework preset. Deploy once to get the final frontend URL; API requests will not work until the backend is deployed.

### 3. Deploy the API (Render)
Create a Blueprint deployment from the repository using `render.yaml`. When prompted, provide:

- `CLIENT_ORIGIN`: the exact Vercel origin, such as `https://your-project.vercel.app` (no trailing slash)
- `MONGO_URI`: the MongoDB Atlas connection string
- `JWT_SECRET` and `JWT_REFRESH_SECRET`: separate, random secrets of at least 32 characters; production startup rejects missing or identical secrets

Render supplies `PORT` automatically. The backend requires explicit `MONGO_URI`, JWT secrets, and an HTTPS `CLIENT_ORIGIN` in production. The API and migration use the same `connectDatabase()` configuration and MongoDB URI; both target the same database and Mongoose `User` collection (`users`). With no database path in `MONGO_URI`, MongoDB selects the `test` database. The selected database is logged by name only, never with URI credentials. Render only supports `preDeployCommand` for paid web services, so this project does not configure it. The API reports stale email indexes at startup but continues serving; it never runs a migration automatically. The manual migration first supports a read-only inspection that lists the target database, collection, and actual indexes. After confirming that target is the intended production database, run the migration explicitly. It creates and verifies the partial unique email index before removing legacy non-sparse unique email indexes, then verifies and lists the final indexes. It changes index metadata only and does not modify users or bookings. The app trusts one proxy hop in production for correct client IP/rate-limit behavior. Authentication does not require an SMS provider. Existing accounts remain in place and can log in using their stored mobile number and password. Then verify `https://<your-api>.onrender.com/health` returns an `ok` status.

#### Manual production auth-index migration

The migration is not a Render pre-deploy command because Render supports `preDeployCommand` only for paid web services, private services, and background workers. Build and deploy the backend first; it will start even if the old index is present, and will log the index issue without changing the database. Then, from PowerShell in the repository root, build the current backend and enter the exact `MONGO_URI` configured for the Render API using the hidden prompt below. Do not paste the URI into a command or commit it. The process environment value takes precedence over `backend/.env`.

```powershell
npm --prefix backend run build
$env:NODE_ENV = "development"
$secureUri = Read-Host "Paste the Render MONGO_URI (hidden input)" -AsSecureString
$uriPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureUri)
try {
    $env:MONGO_URI = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($uriPointer)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($uriPointer)
}
npm --prefix backend run migrate:auth-schema:inspect
```

Inspect the printed database, collection, and index definitions before continuing. If the URI has no database path, the expected target is `test.users`; stop if that is not the database containing the existing application records. The inspection is read-only and can exit with status 1 when it finds the old index. Only after confirming the target, run the migration and inspect again:

```powershell
npm --prefix backend run migrate:auth-schema
npm --prefix backend run migrate:auth-schema:inspect
Remove-Item Env:\MONGO_URI, Env:\NODE_ENV
```

The final inspection should show `email_present_unique` with the string-email partial filter and no non-sparse unique email index such as `email_1`. The migration changes indexes only; it does not delete or update users, bookings, or other application records.

### 4. Connect and redeploy the frontend
In Vercel, set `NEXT_PUBLIC_API_URL` to `https://<your-api>.onrender.com/api`, then redeploy. The frontend uses this API URL for both REST and Socket.IO connections.

### Authentication integration test
With a local MongoDB instance, run the API build and auth integration test from the repository root. The test only operates on the dedicated `roadside-aaa-auth-test` database and removes only the unique fixture accounts created during that run:

```powershell
npm --prefix backend run build
$env:TEST_MONGO_URI = "mongodb://127.0.0.1:27017/roadside-aaa-auth-test"
npm --prefix backend run test:auth
```

It covers direct customer/mechanic registration, password hashing, duplicate mobile numbers, admin registration rejection, mobile/password login, role-protected backend endpoints, and the absence of OTP endpoints. It also runs the safe index migration before creating test accounts.

### Registration duplicate-index regression test
Run the isolated registration regression suite in a disposable local MongoDB database. It verifies two distinct numbers and a repeated number, exercises the safe index migration against an intentionally misconfigured optional-email index, and removes only its two uniquely generated test accounts:

```powershell
$env:TEST_MONGO_URI = "mongodb://127.0.0.1:27017/roadside-aaa-registration-test"
npm --prefix backend run test:registration
Remove-Item Env:\TEST_MONGO_URI
```

### Booking workflow integration test
The booking workflow suite requires a reachable MongoDB instance and uses only the dedicated `roadside-aaa-booking-test` database. It creates unique test accounts and booking data, then removes only records tied to those test account IDs; it never drops a database or runs migrations. Do not point `TEST_MONGO_URI` at production or a database containing application data.

```powershell
$env:TEST_MONGO_URI = "mongodb://127.0.0.1:27017/roadside-aaa-booking-test"
npm --prefix backend run test:booking-workflow
Remove-Item Env:\TEST_MONGO_URI
```

The suite exercises online/offline order notifications, concurrent acceptance, customer/mechanic/admin access boundaries, authorized live-location delivery, completion amount validation, and earnings based on the final service amount. A separate `npm --prefix backend run test:booking-rules` command checks booking validation, optional coordinates, and estimate calculation without a database.

---

## License

MIT License — Roadside AAA Team.
