# 🎬 BookMyScreen – Movie Ticket Booking Platform

A full-stack movie ticket booking application inspired by modern platforms like BookMyShow. BookMyScreen allows users to explore movies, browse theatres and showtimes, reserve seats in real time, and book movie tickets through secure online payments.

Built with **React, Vite, Node.js, Express, TypeScript, MongoDB, Redis, Socket.IO, and Razorpay**.

---

## ✨ Features

- 🎥 **Movie Discovery** – Browse available movies and explore their details.
- 🔎 **Search & Filters** – Search titles and filter by language or show format.
- 📍 **Location Selection** – Choose a theatre state/location, with a default when geolocation is unavailable.
- 🏢 **Theatre & Show Management** – Explore theatres, showtimes, and available screenings.
- 💺 **Real-Time Seat Reservation** – Reserve seats with Redis-backed temporary seat locking.
- ⚡ **Live Seat Updates** – Socket.IO integration for real-time seat availability updates.
- 🔐 **Secure Authentication** – Email OTP-based sign-in and token-based authentication.
- 💳 **Online Payments** – Razorpay payment gateway integration.
- 📧 **Email Verification** – OTP delivery through the Resend HTTPS API.
- 🛡️ **Administrator Workspace** – Role-protected catalogue, screen, showtime, booking, payment, user, and audit-log management.
- 🗄️ **Database Management** – MongoDB with replica-set support for transactional bookings.
- 🐳 **Docker Support** – Run the complete application using Docker Compose.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React, Vite, TypeScript |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB |
| Caching & Seat Locking | Redis |
| Real-Time Communication | Socket.IO |
| Authentication | Email OTP, Access & Refresh Tokens |
| Payment Gateway | Razorpay |
| Containerization | Docker, Docker Compose |
| Deployment | Render, Vercel |
| Cloud Database | MongoDB Atlas |
| Managed Redis | Upstash |

---

## 📁 Project Structure

```text
BookMyScreen/
│
├── apps/
│   ├── frontend/
│   │   └── React + Vite Application
│   │
│   └── backend/
│       ├── Express + TypeScript API
│       ├── Seed Scripts
│       └── Dockerfile
│
├── docs/
│   ├── mongodb-replica-set-notes.txt
│   └── BookMyScreen_Project_Summary.pdf
│
├── docker-compose.yml
├── docker-compose.local.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Git](https://git-scm.com/)
- Resend account and a verified sender domain
- Razorpay test API credentials

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/<repository-name>.git

cd BookMyScreen
```

### 2. Configure Environment Variables

Copy the example environment file:

**PowerShell:**

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure the required variables.

Generate secure secrets using Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate three different secrets for:

- `ACCESS_TOKEN_SECRET`
- `REFRESH_TOKEN_SECRET`
- `HASH_SECRET`

Also configure:

- `RESEND_API_KEY`
- `EMAIL_FROM`
- `RAZORPAY_API_KEY`
- `RAZORPAY_SECRET_KEY`
- `VITE_RAZORPAY_API_KEY`

Create an API key in Resend and verify the domain used in `EMAIL_FROM`. For example, use `BookMyScreen <verify@yourdomain.com>` after `yourdomain.com` is verified. Keep `RESEND_API_KEY` private and never add it to frontend environment variables.

### 3. Run with Docker

Make sure Docker Desktop is running.

Validate the Docker configuration:

```bash
docker compose config --quiet
```

Build and start the application:

```bash
docker compose up --build -d
```

Check running containers:

```bash
docker compose ps
```

Check backend health:

```powershell
Invoke-RestMethod http://localhost:9000/healthz
```

### 4. Access the Application

| Service | URL |
|---|---|
| Frontend | http://localhost:8080 |
| Backend API | http://localhost:9000 |
| Backend Health | http://localhost:9000/healthz |

### 5. Grant Administrator Access

1. Sign in through the normal email OTP flow and finish account activation for the account that should administer the platform.
2. Run the promotion command from the repository root, pointing it at that exact email:

```powershell
$env:ADMIN_EMAIL = "admin@example.com"
npm --prefix apps\backend run admin:promote
Remove-Item Env:\ADMIN_EMAIL
```

The script only promotes an existing, activated account in the configured MongoDB database. It does not create a user, accept a password, or expose an administrator signup endpoint. Visit `/admin` and sign in with that account. The backend checks the user role from MongoDB on every protected request; frontend route guards are only an additional UX layer.

For production, first deploy the backend code and confirm the intended Render service is connected to the correct production database. Then run the compiled script from a controlled Render shell with `ADMIN_EMAIL` set for that one invocation:

```sh
ADMIN_EMAIL=admin@example.com node dist/scripts/promote-admin.js
```

Do not run the command against production until you have confirmed the target database and intended account. Remove the temporary environment variable after the command. Do not put `ADMIN_EMAIL` in Vercel variables.

### Admin Workspace

After deploying the updated frontend and backend, open `/admin` on your BookMyScreen site and sign in with the promoted account.

| Section | Available operations |
|---|---|
| Overview | View database-backed catalogue, customer, booking, and captured-payment totals and trends. |
| Movies | Add, edit, search, and archive movies. A movie with scheduled shows cannot be archived. |
| Theatres | Add, edit, search, and deactivate theatres when they have no upcoming shows. |
| Screens | Configure a theatre's seat rows, seat categories, and capacity. |
| Showtimes | Schedule, edit, cancel, reschedule, and delete shows. Scheduling checks the selected screen for overlaps and a 20-minute changeover; shows referenced by bookings cannot be edited, cancelled, or deleted. |
| Bookings | Search and review booking records and their screening details. |
| Payments | Review captured payments attached to confirmed bookings. This is not a failed-payment or refund ledger. |
| Customers | Search accounts and suspend or restore standard customer access. Administrator accounts cannot be suspended from this page. |
| Audit log | Review successful administrator write actions, including actor, route, and timestamp. |

The backend enforces administrator authorization on every `/api/v1/admin` request; hiding or changing frontend routes does not grant access. Writes also require the existing CSRF protection. Coupons, reviews, notifications, editable platform settings, failed-payment history, and refunds are not implemented because the application does not currently have the necessary models or integrations; their dashboard sections report this rather than displaying sample data.

---

## 🌱 Database Seeding

If you are using an empty database, populate it with demo movies, theatres, and shows.

Run the following commands:

```bash
docker compose exec backend npm run seed:movies:prod

docker compose exec backend npm run seed:theaters:prod

docker compose exec backend npm run seed:shows:prod
```

**Warning:** These seed scripts delete and recreate their respective collections. Run them only when you intentionally want to seed or replace demo data.

---

## ☁️ Deployment Guide

The recommended production architecture uses:

| Service | Platform |
|---|---|
| Frontend | Vercel |
| Backend API | Render |
| Database | MongoDB Atlas |
| Redis | Upstash |
| Payments | Razorpay |

### 1. MongoDB Atlas

1. Create a MongoDB Atlas account.
2. Create a cluster.
3. Create a database user.
4. Configure network access.
5. Copy your MongoDB connection URI.

Set it as:

```env
MONGO_REPLICA_STRING=your_mongodb_connection_uri
```

MongoDB replica-set support is required for transactional booking operations.

### 2. Upstash Redis

1. Create an Upstash account.
2. Create a Redis database.
3. Copy the TLS connection URL.

Set:

```env
REDIS_URL=rediss://your-redis-connection-url
```

Use credentials that allow read and write operations.

### 3. Deploy Backend on Render

1. Push your project to a private GitHub repository.
2. Create a new Web Service on Render.
3. Connect your GitHub repository.
4. Configure the following:

| Setting | Value |
|---|---|
| Runtime | Docker |
| Root Directory | `apps/backend` |
| Health Check Path | `/healthz` |

Add these environment variables in Render:

```env
NODE_ENV=production

MONGO_REPLICA_STRING=your_mongodb_uri
REDIS_URL=your_redis_url

ACCESS_TOKEN_SECRET=your_access_secret
REFRESH_TOKEN_SECRET=your_refresh_secret
HASH_SECRET=your_hash_secret

RESEND_API_KEY=re_your_api_key
EMAIL_FROM=BookMyScreen <verify@yourdomain.com>

RAZORPAY_API_KEY=your_razorpay_test_key
RAZORPAY_SECRET_KEY=your_razorpay_test_secret

FRONTEND_URL=your_vercel_frontend_url

COOKIE_SECURE=true
COOKIE_SAME_SITE=none
```

Wait until the Render service becomes healthy.

In Resend, open **Domains**, add the domain used by `EMAIL_FROM`, and publish the SPF and DKIM DNS records Resend provides at your DNS host. Wait until Resend marks the domain verified, then use a sender address on that domain. Do not use the unverified domain placeholder from the examples.

If OTP emails fail, check the Render backend logs for the safe failure category and confirm `RESEND_API_KEY` and `EMAIL_FROM` are configured on the backend service. Redeploy the backend after changing them.

### 4. Deploy Frontend on Vercel

1. Open Vercel.
2. Import your GitHub repository.
3. Set the root directory to `apps/frontend`.
4. Configure the build settings.

| Setting | Value |
|---|---|
| Framework | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Root Directory | `apps/frontend` |

Configure these environment variables:

```env
VITE_BACKEND_URL=https://your-render-service.onrender.com/api/v1

VITE_SOCKET_URL=https://your-render-service.onrender.com

VITE_RAZORPAY_API_KEY=your_razorpay_test_key
```

Replace `your-render-service` with the actual Render service hostname. Do not set
`VITE_BACKEND_URL` to `localhost` in Vercel; Vite embeds this value into the
production bundle, and the frontend now rejects missing or localhost backend
URLs in production.

Deploy the frontend.

After deployment, update `FRONTEND_URL` in Render with the exact Vercel frontend origin and redeploy the backend.

**Note:** Vite environment variables are embedded during the build process. Redeploy the frontend whenever you change them.

The frontend requests a CSRF token from the backend when it starts and includes it with protected requests. Keep the frontend origin listed in Render's `FRONTEND_URL`; do not use a wildcard.

Administrator endpoints are mounted under `/api/v1/admin` and require both the existing authenticated HttpOnly-cookie session and a database user with `role: "admin"`. All administrator writes require CSRF validation and successful changes are recorded in the administrator audit log. Movies and theatres can be activated or archived; screens configure seat rows; showtimes are checked for overlapping intervals on the same configured screen with a 20-minute changeover buffer. Showtimes with bookings cannot be edited or deleted.

The dashboard's payment totals and payment list use verified, captured bookings only. The current payment integration does not retain failed payment attempts or process/record refunds. Coupons, reviews, notifications, and editable platform settings do not have backend models or integrations yet, so those sections explicitly remain unavailable rather than showing mock data.

Movie API endpoints are:

- `GET /api/v1/movies` — list movies; accepts optional `?search=<title fragment>`.
- `GET /api/v1/movies/recommended` — recommended movies.
- `GET /api/v1/movies/:id` — movie details.

After deployment, open the Render service's `/healthz` endpoint and check the
movie endpoints above. Confirm the Vercel build environment uses the same
Render hostname and that Render's `FRONTEND_URL` is the exact deployed Vercel
origin.

---

## 🧪 Testing Checklist

Run the automated checks from the corresponding app directories:

```powershell
Set-Location apps\backend
npm test

Set-Location ..\frontend
npm run lint
npm run build
```

`npm test` builds the backend and runs focused Node.js tests for Redis URL normalization, movie search validation and matching, screen/showtime validation and overlap handling, administrator authorization, suspended-account login, seat pricing, location-filter escaping, and CSRF enforcement.

Before considering the deployment ready, verify:

- [ ] Frontend loads successfully.
- [ ] Backend health endpoint returns an OK response.
- [ ] MongoDB connection works.
- [ ] Redis connection works.
- [ ] Email OTP is delivered successfully.
- [ ] User authentication works.
- [ ] Seat availability updates in real time.
- [ ] Seat reservations expire correctly.
- [ ] Razorpay test payments work.
- [ ] Booking transactions complete successfully.

---

## 🔒 Security & Production Considerations

Before accepting real payments:

- Never commit `.env` files or expose private credentials.
- OTP sends and verification attempts are rate-limited using Redis; keep the Redis service available.
- Cookie-authenticated write requests require a CSRF token. The frontend obtains this automatically from the API.
- Allow only the deployed frontend origin in `FRONTEND_URL`; Socket.IO connections use the same origin allowlist.
- Use HTTPS for frontend and backend communication.
- Keep MongoDB credentials and Redis credentials private.
- Configure MongoDB backups and restricted network access.
- Implement and test Razorpay payment webhooks.
- Add payment reconciliation and refund/recovery handling.
- Configure a Redis Socket.IO adapter before scaling the backend horizontally.
- Keep one backend instance until multi-instance Socket.IO broadcasting is configured.
- Test the complete booking and payment flow using Razorpay test credentials before switching to live mode.

---

## 🐳 Useful Docker Commands

| Command | Description |
|---|---|
| `docker compose up --build -d` | Build and start containers |
| `docker compose ps` | Check running containers |
| `docker compose logs --tail 100 backend` | View backend logs |
| `docker compose down` | Stop and remove containers |
| `docker compose config --quiet` | Validate Docker configuration |

**Important:** `docker compose down` preserves named MongoDB and Redis volumes. Avoid using `-v` unless you intentionally want to delete stored database data.

---



## 👨‍💻 Author

**Mohd Musab**

- GitHub: [@mohdmusab701](https://github.com/mohdmusab701)

---



---

⭐ If you find this project useful, consider giving it a star on GitHub!