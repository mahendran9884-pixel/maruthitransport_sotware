# Maruthi Transport

Complete fleet, orders, client payments, expenses, vehicle compliance tracking, and driver weekly salary management software built according to the Maruthi Transport workflow.

## Key Features

- **Role-Based Login & Working Forgot Password**
  - Separate **Admin** and **Driver** portals.
  - **Forgot Password** looks up the email registered with the entered username and sends a secure 30-minute password reset link via SMTP (`nodemailer`) — plus a built-in **Local Email Outbox Preview** so you can test password resets immediately before configuring Gmail SMTP.
- **Admin Console**
  - **Dashboard**: Total Revenue, Net Profit, Total Expenses (operating + ₹500/load driver salaries), Pending Payments, interactive Bar & Donut Charts, Vehicle Document Alerts, Recent Orders & Completed Loads.
  - **Home (Client Details)**: Client Name, Number, Site, Material, Total Loads, Amount per Load, auto-calculated Total Amount, Date, plus quick-create Order shortcut.
  - **Orders**: Linked to Clients (from Home) and Vehicles. Assigning a **Vehicle No** automatically routes the order to that vehicle's assigned **Driver**.
  - **Payments**: Client Name, Number, Site, Payment Mode, Payment Status, Amount Paid, Total Amount, auto Balance Due, Date, and printable **Payment Receipts**.
  - **Tracking (Fleet & Drivers)**:
    - **Vehicles**: Vehicle No, Model, Fitness, Pollution, Tax, Insurance, Permit expiry dates with automatic Valid / Expiring Soon / Expired alerts.
    - **Drivers**: Name, License No, Number, Address, Assigned Vehicle, and Driver Login account (username, email, password).
  - **Expenses**: Tyre Puncture, Diesel, Loading, Food (and custom types) linked to Vehicle No & Driver Name with category totals.
  - **Driver Salaries**: Weekly Monday–Sunday salary report (`₹500` per completed load) for every driver, load-by-load expansion, **Mark Paid**, Print & CSV export.
  - **Settings**: Configure Gmail / SMTP credentials for real reset-link emails, view Email Outbox, and change admin password.
- **Driver Portal (Mobile-First)**
  - **My Assigned Orders**: Shows orders assigned to the driver's vehicle number (`Order ID`, `Client Name`, tap-to-call `Number`, `Address`, `Material`, progress).
  - **Interactive "Slide to Complete ₹500"**: Drag/swipe to mark each load completed — instantly adds `₹500` to the driver's weekly salary.
  - **My Payments**: Shows This Week's Salary, Unpaid/Pending, Paid, Total Earned, Weekly Salary Report, and Load History.
- **Standard Material Presets**: `Rupis`, `Savudu`, `M Sand`, `P Sand`, `Gravel`, `Blue Metals`, `Hot Milling`, `Kalava Thul` (custom materials also supported).

## Quick Start

1. Build the frontend:
   ```bash
   npm run build
   ```
2. Copy `.env.example` to `.env` and set `ADMIN_INITIAL_USERNAME`, `ADMIN_INITIAL_EMAIL`, and a unique `ADMIN_INITIAL_PASSWORD` of at least 12 characters. Leave `DATABASE_URL` empty for local SQLite, or set it to a Supabase Postgres connection string.
3. Start the server (creates the initial admin account when the users table is empty):
   ```bash
   npm start
   ```
   Or double-click **`start.bat`** on Windows.
4. Open **http://localhost:4000** in your browser.

Without `DATABASE_URL`, local development uses SQLite at `server/data/maruthi_transport.db`. With `DATABASE_URL`, the server uses Supabase Postgres. Existing SQLite data is not automatically copied to Supabase.

## Enabling Real Forgot Password Emails (Optional)

Go to **Admin → Settings → Email / SMTP Configuration** (or copy `.env.example` to `.env`):
- **Host**: `smtp.gmail.com`
- **Port**: `587` (SSL unchecked)
- **Username**: your Gmail address
- **Password**: a Gmail **App Password**

## Production deployment and security

- Production uses Supabase Postgres via `DATABASE_URL`; use the Transaction Pooler connection string for Vercel serverless functions and keep it private. Apply `server/migrations/001_initial_schema.sql` once in the Supabase SQL Editor before deploying.
- Set `NODE_ENV=production`, `APP_URL` to the public HTTPS origin, and `DATABASE_URL` in the Vercel project's Production environment. Production startup refuses a missing or non-HTTPS `APP_URL`.
- Set the Vercel project Root Directory to the repository root (not `client`) so both `api/` functions and `client/dist` are included. `vercel.json` supplies the build, static output, and SPA fallback configuration.
- On the first start with an empty users table, set `ADMIN_INITIAL_USERNAME`, `ADMIN_INITIAL_EMAIL`, and a unique `ADMIN_INITIAL_PASSWORD` of at least 12 characters. These bootstrap values are only used to create the initial admin account; existing users are not modified.
- Set SMTP values (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) as private hosting environment variables. Production ignores SMTP values submitted through the Admin Settings form.
- Login, reset requests, and reset submissions have per-process IP throttles. The app records request method, path, status, user ID and client IP for 180 days; do not log request bodies or tokens. Vercel's serverless instances do not share the in-memory throttles, so configure shared rate limits and central log retention at the hosting layer for production.
- Review administrator access and provide users with an organisation-specific privacy notice and contact for privacy requests before entering real personal data. The notice should describe the data collected (including driver contact/license information), purposes, retention, access, sharing, and how people can raise requests or grievances.
- Use a security review and applicable legal advice before production. These code changes add safeguards but do not certify compliance with Indian law or government website standards.
