# Digifluence Work Tracker (`Digi-WorkTracker`)

Full-width desktop & mobile employee work tracker backed by **MySQL** with **zero dummy data** and a **First-Run Admin Setup** screen.

## Structure
- `app/` — React 19 + TypeScript + Vite + Tailwind v4 frontend
- `server/` — Node.js + Express + MySQL (`mysql2`, `bcryptjs`, `nodemailer`) API + static SPA server

## 1. MySQL Setup (Zero Dummy Data)
1. Create a MySQL database (for example `digi_worktracker`).
2. Import `server/schema.sql` (or let `server/index.js` create all tables automatically on first boot).
3. Copy `server/.env.example` to `server/.env` and set your MySQL + SMTP credentials:
   - `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (for Forgot Password Email OTP)

## 2. Build & Run
```bash
# 1. Build frontend
cd app
npm install
npm run build

# 2. Start MySQL backend (also serves app/dist on one port)
cd ../server
npm install
npm start
```

On first launch with an empty `employees` table, opening the site shows **Create Admin Account** (`First-Run Admin Setup`) with zero dummy data.

## 3. Deploy Live on a Subdomain (e.g. `tracker.digifluence.in`)
1. Add a DNS `A` record (for VPS/cPanel) or `CNAME` (for Railway/Render/Vercel) for your subdomain (`tracker.digifluence.in`).
2. Point your subdomain reverse proxy (Nginx / cPanel Node.js App / Railway) to `server/index.js` (`PORT=3001`), set `CORS_ORIGIN=https://tracker.digifluence.in`, and enable HTTPS/SSL.
3. If hosting `app/` separately on Vercel, set `VITE_API_URL=https://api.digifluence.in` in Vercel Environment Variables and deploy `app/`.
