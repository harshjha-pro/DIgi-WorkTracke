import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import nodemailer from 'nodemailer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const TABLES = [
  'employees', 'templates', 'projects', 'assignments', 'entries', 'checkins', 'tasks',
  'leaves', 'corrections', 'tickets', 'ticket_messages', 'faqs', 'applause',
  'notifications', 'audit', 'cutoff_extensions', 'settings', 'sheets',
]

const ALLOWED_TABLES = new Set(TABLES)
const PORT = Number(process.env.PORT || 3001)

const pool = process.env.DATABASE_URL
  ? mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 10,
    })
  : mysql.createPool({
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'digi_worktracker',
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: false,
    })

async function ensureSchema() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8')
  const statements = sql
    .split(/;\s*\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('--'))
  for (const stmt of statements) {
    await pool.query(stmt)
  }
}

function parsePayload(raw) {
  if (typeof raw === 'string') return JSON.parse(raw)
  return raw
}

function makeMailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS || '',
    },
  })
}

async function readAllTables() {
  const tables = {}
  for (const t of TABLES) {
    const [rows] = await pool.query(`SELECT payload FROM \`${t}\``)
    tables[t] = rows.map((r) => parsePayload(r.payload))
  }
  return tables
}

const app = express()
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : true,
  credentials: true,
}))
app.use(express.json({ limit: '5mb' }))

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true, database: 'mysql' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Database connection error' })
  }
})

app.get('/api/bootstrap', async (_req, res) => {
  try {
    const tables = await readAllTables()
    res.json({
      hasUsers: tables.employees.length > 0,
      tables,
      syncedAt: new Date().toISOString(),
    })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Bootstrap failed' })
  }
})

app.post('/api/setup', async (req, res) => {
  const { name, email, password, orgName } = req.body || {}
  const cleanName = String(name || '').trim()
  const cleanEmail = String(email || '').trim().toLowerCase()
  const cleanPw = String(password || '')
  const cleanOrg = String(orgName || 'Digifluence').trim() || 'Digifluence'

  if (!cleanName) return res.status(400).json({ error: 'Admin name is required.' })
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Enter a valid work email address.' })
  }
  if (cleanPw.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' })

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [existing] = await conn.query('SELECT COUNT(*) AS cnt FROM employees')
    if (existing[0].cnt > 0) {
      await conn.rollback()
      return res.status(409).json({ error: 'Admin account already exists. Please log in.' })
    }

    const now = new Date().toISOString()
    const todayStr = now.slice(0, 10)
    const admin = {
      id: 'emp-admin-1',
      code: 'EMP001',
      name: cleanName,
      email: cleanEmail,
      role: 'admin',
      status: 'active',
      default_location: 'Office',
      location_editable: true,
      join_date: todayStr,
      offboarded_at: null,
      created_at: now,
    }
    const passwordHash = await bcrypt.hash(cleanPw, 10)

    await conn.query(
      'INSERT INTO employees (id, code, name, email, role, status, password_hash, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [admin.id, admin.code, admin.name, admin.email, admin.role, admin.status, passwordHash, JSON.stringify(admin)],
    )

    const orgSettings = {
      id: 'org',
      org_name: cleanOrg,
      cutoff_day: 6,
      cutoff_time: '16:00',
      locations: ['Office', 'Work From Home', 'Client Site'],
      default_location: 'Office',
      retro_leave_days: 7,
      ticket_flag_days: 3,
      lock_reminder_hours: 12,
      show_weekend: false,
      target_utilization: 80,
      updated_at: now,
    }
    await conn.query(
      'INSERT INTO settings (id, payload) VALUES (?, ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload)',
      ['org', JSON.stringify(orgSettings)],
    )

    await conn.commit()
    const tables = await readAllTables()
    res.json({ user: admin, tables })
  } catch (err) {
    await conn.rollback()
    res.status(500).json({ error: err instanceof Error ? err.message : 'Setup failed' })
  } finally {
    conn.release()
  }
})

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {}
  const cleanEmail = String(email || '').trim().toLowerCase()
  const cleanPw = String(password || '')
  if (!cleanEmail || !cleanPw) return res.status(400).json({ error: 'Email and password are required.' })

  try {
    const [rows] = await pool.query('SELECT status, password_hash, payload FROM employees WHERE email = ? LIMIT 1', [cleanEmail])
    if (!rows.length) return res.status(401).json({ error: 'No account found for that email address.' })
    const row = rows[0]
    if (row.status !== 'active') return res.status(403).json({ error: 'This account has been offboarded. Access is revoked.' })
    if (!row.password_hash) return res.status(401).json({ error: 'Password not set. Use Forgot password? to set one via OTP.' })
    const valid = await bcrypt.compare(cleanPw, row.password_hash)
    if (!valid) return res.status(401).json({ error: 'Incorrect password.' })
    res.json({ user: parsePayload(row.payload) })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed' })
  }
})

app.post('/api/auth/forgot-otp', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
  if (!cleanEmail) return res.status(400).json({ error: 'Enter your work email address.' })

  try {
    const [rows] = await pool.query('SELECT name, status FROM employees WHERE email = ? LIMIT 1', [cleanEmail])
    if (!rows.length) return res.status(404).json({ error: 'No account found for that email address.' })
    if (rows[0].status !== 'active') return res.status(403).json({ error: 'This account has been offboarded.' })

    const otp = String(Math.floor(100000 + Math.random() * 900000))
    const otpHash = await bcrypt.hash(otp, 8)
    const expiresAt = Date.now() + 10 * 60_000

    await pool.query(
      'INSERT INTO password_reset_otps (email, otp_hash, expires_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE otp_hash = VALUES(otp_hash), expires_at = VALUES(expires_at)',
      [cleanEmail, otpHash, expiresAt],
    )

    const mailer = makeMailer()
    let deliveredVia = 'smtp'
    if (mailer) {
      await mailer.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: cleanEmail,
        subject: 'Digifluence Work Tracker — Password Reset OTP',
        text: `Hi ${rows[0].name},\n\nYour 6-digit password reset OTP is: ${otp}\n\nThis code expires in 10 minutes.\n`,
      })
    } else {
      deliveredVia = 'local'
    }

    res.json({
      email: cleanEmail,
      name: rows[0].name,
      expiresInMinutes: 10,
      deliveredVia,
      ...(deliveredVia === 'local' ? { otp } : {}),
    })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to send OTP' })
  }
})

app.post('/api/auth/reset-password', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
  const cleanOtp = String(req.body?.otp || '').trim()
  const newPassword = String(req.body?.newPassword || '')

  if (!cleanEmail || !/^\d{6}$/.test(cleanOtp)) {
    return res.status(400).json({ error: 'Enter your email and 6-digit OTP.' })
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' })
  }

  try {
    const [otpRows] = await pool.query('SELECT otp_hash, expires_at FROM password_reset_otps WHERE email = ? LIMIT 1', [cleanEmail])
    if (!otpRows.length) return res.status(400).json({ error: 'Invalid or expired OTP.' })
    if (Date.now() > Number(otpRows[0].expires_at)) return res.status(400).json({ error: 'This OTP has expired.' })
    const valid = await bcrypt.compare(cleanOtp, otpRows[0].otp_hash)
    if (!valid) return res.status(400).json({ error: 'Invalid OTP code.' })

    const passwordHash = await bcrypt.hash(newPassword, 10)
    await pool.query('UPDATE employees SET password_hash = ? WHERE email = ?', [passwordHash, cleanEmail])
    await pool.query('DELETE FROM password_reset_otps WHERE email = ?', [cleanEmail])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Password reset failed' })
  }
})

app.post('/api/auth/change-password', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
  const currentPassword = String(req.body?.currentPassword || '')
  const newPassword = String(req.body?.newPassword || '')
  if (!cleanEmail || newPassword.length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters.' })
  }
  try {
    const [rows] = await pool.query('SELECT password_hash FROM employees WHERE email = ? LIMIT 1', [cleanEmail])
    if (!rows.length) return res.status(404).json({ error: 'Account not found.' })
    if (rows[0].password_hash) {
      const ok = await bcrypt.compare(currentPassword, rows[0].password_hash)
      if (!ok) return res.status(401).json({ error: 'Current password is incorrect.' })
    }
    const passwordHash = await bcrypt.hash(newPassword, 10)
    await pool.query('UPDATE employees SET password_hash = ? WHERE email = ?', [passwordHash, cleanEmail])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Password update failed' })
  }
})

app.get('/api/sync/pull', async (_req, res) => {
  try {
    const tables = await readAllTables()
    res.json({ tables, syncedAt: new Date().toISOString() })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Pull failed' })
  }
})

app.get('/api/public/sheet/:token', async (req, res) => {
  const token = String(req.params.token || '').trim()
  if (!token) return res.status(400).json({ error: 'Missing share token.' })
  try {
    const [rows] = await pool.query('SELECT payload FROM `sheets`')
    const sheet = rows
      .map((r) => parsePayload(r.payload))
      .find((s) => s && s.is_public && s.public_token === token)
    if (!sheet) return res.status(404).json({ error: 'Shared sheet not found or no longer public.' })
    res.json({ sheet })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load shared sheet' })
  }
})

app.post('/api/sync/push', async (req, res) => {
  const ops = Array.isArray(req.body?.ops) ? req.body.ops : []
  if (!ops.length) return res.json({ ok: true, count: 0 })

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    for (const op of ops) {
      const table = op?.table
      const id = String(op?.id || '')
      if (!ALLOWED_TABLES.has(table) || !id) continue

      if (op.op === 'delete') {
        await conn.query(`DELETE FROM \`${table}\` WHERE id = ?`, [id])
      } else if (op.op === 'upsert' && op.row) {
        const row = op.row
        if (table === 'employees') {
          await conn.query(
            `INSERT INTO employees (id, code, name, email, role, status, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               code = VALUES(code),
               name = VALUES(name),
               email = VALUES(email),
               role = VALUES(role),
               status = VALUES(status),
               payload = VALUES(payload)`,
            [
              id,
              String(row.code || ''),
              String(row.name || ''),
              String(row.email || '').toLowerCase(),
              row.role === 'admin' ? 'admin' : 'employee',
              row.status === 'offboarded' ? 'offboarded' : 'active',
              JSON.stringify(row),
            ],
          )
        } else {
          await conn.query(
            `INSERT INTO \`${table}\` (id, payload) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE payload = VALUES(payload)`,
            [id, JSON.stringify(row)],
          )
        }
      }
    }
    await conn.commit()
    res.json({ ok: true, count: ops.length, syncedAt: new Date().toISOString() })
  } catch (err) {
    await conn.rollback()
    res.status(500).json({ error: err instanceof Error ? err.message : 'Sync push failed' })
  } finally {
    conn.release()
  }
})

// Serve built React frontend when present (single-host subdomain deploy)
const distDir = path.resolve(__dirname, '../app/dist')
if (fs.existsSync(distDir) && process.env.SERVE_SPA !== 'false') {
  app.use(express.static(distDir))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'))
  })
}

ensureSchema()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Digi-WorkTracker MySQL server listening on port ${PORT}`)
    })
  })
  .catch((err) => {
    console.error('Failed to initialize MySQL schema:', err)
    process.exit(1)
  })
