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
- **Standard Material Presets**: `Rupis`, `Savudu`, `M Sand`, `P Sand`, `Gravel`, `Blue Metals`, `Hot Milling` (custom materials also supported).

## Demo Login Accounts

| Role   | Username  | Email                         | Password    |
|--------|-----------|-------------------------------|-------------|
| Admin  | `admin`   | `admin@maruthitransport.com`  | `admin123`  |
| Driver | `ravi`    | `ravi@maruthitransport.com`   | `driver123` |
| Driver | `senthil` | `senthil@maruthitransport.com`| `driver123` |
| Driver | `karthik` | `karthik@maruthitransport.com`| `driver123` |

## Quick Start

1. Build the frontend:
   ```bash
   npm run build
   ```
2. Start the server (auto-creates & seeds SQLite database at `server/data/maruthi_transport.db`):
   ```bash
   npm start
   ```
   Or double-click **`start.bat`** on Windows.
3. Open **http://localhost:4000** in your browser.

## Enabling Real Forgot Password Emails (Optional)

Go to **Admin → Settings → Email / SMTP Configuration** (or copy `.env.example` to `.env`):
- **Host**: `smtp.gmail.com`
- **Port**: `587` (SSL unchecked)
- **Username**: your Gmail address
- **Password**: a Gmail **App Password**
