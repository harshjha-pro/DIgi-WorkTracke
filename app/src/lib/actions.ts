// All mutations go through here so every change is audited and notifications are raised consistently.
import { store } from './db'
import { fmtDate, fmtRange, today, weekStart } from './dates'
import {
  empName, healthOf, hoursByKey, isDateLocked, nextCode, nowIso, projectLabel, projectUsed, settings, sumH, uid,
} from './logic'
import type {
  Applause, AuditLog, CorrectionProposal, CorrectionRequest, DailyCheckIn, Employee, Faq, LeaveRequest, Location, OrgSettings, Project,
  ProjectReport, StageTemplate, TaskPriority, TaskStatus, Ticket, TicketStatus, WorkEntry, WorkSheet, WorkTask,
} from './types'

// ---------- session ----------
const SESSION_KEY = 'wt-user'
const PASSWORDS_KEY = 'wt-passwords'
const RESET_OTP_KEY = 'wt-reset-otps'

function readMap<T>(key: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Record<string, T>) : {}
  } catch {
    return {}
  }
}

export function currentUserId() {
  return localStorage.getItem(SESSION_KEY)
}
export function currentUser(): Employee | undefined {
  return store.get('employees', currentUserId())
}
export function login(id: string) {
  const e = store.get('employees', id)
  if (!e) throw new Error('Unknown user')
  if (e.status !== 'active') throw new Error('This account has been offboarded. Access is revoked.')
  localStorage.setItem(SESSION_KEY, id)
}
export async function setupFirstAdmin(input: { name: string; email: string; password: string; orgName?: string }) {
  const cleanName = input.name.trim()
  const cleanEmail = input.email.trim().toLowerCase()
  const cleanPw = input.password
  const cleanOrg = (input.orgName || 'Digifluence').trim() || 'Digifluence'
  if (!cleanName) throw new Error('Admin name is required.')
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid work email address.')
  if (!cleanPw || cleanPw.length < 6) throw new Error('Password must be at least 6 characters.')

  const api = store.getApiUrl()
  if (api !== null) {
    const res = await fetch(`${api}/api/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cleanName, email: cleanEmail, password: cleanPw, orgName: cleanOrg }),
    })
    const json = (await res.json()) as { user?: Employee; tables?: Record<string, { id: string }[]>; error?: string }
    if (!res.ok || !json.user) throw new Error(json.error || 'Setup failed.')
    if (json.tables) store.replaceTables(json.tables)
    localStorage.setItem(SESSION_KEY, json.user.id)
    return json.user
  }

  if (store.all('employees').length > 0) throw new Error('Admin account already exists.')
  const now = nowIso()
  const admin: Employee = {
    id: 'emp-admin-1',
    code: 'EMP001',
    name: cleanName,
    email: cleanEmail,
    role: 'admin',
    status: 'active',
    default_location: 'Office',
    location_editable: true,
    join_date: today(),
    offboarded_at: null,
    created_at: now,
  }
  store.upsert('employees', admin)
  store.upsert('settings', {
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
  })
  const savedPasswords = readMap<string>(PASSWORDS_KEY)
  savedPasswords[cleanEmail] = cleanPw
  localStorage.setItem(PASSWORDS_KEY, JSON.stringify(savedPasswords))
  localStorage.setItem(SESSION_KEY, admin.id)
  return admin
}

export async function loginWithEmail(email: string, password: string) {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail) throw new Error('Enter your work email address.')
  if (!password || password.length < 4) throw new Error('Password must be at least 4 characters.')

  const api = store.getApiUrl()
  if (api !== null) {
    const res = await fetch(`${api}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, password }),
    })
    const json = (await res.json()) as { user?: Employee; error?: string }
    if (!res.ok || !json.user) throw new Error(json.error || 'Unable to sign in.')
    localStorage.setItem(SESSION_KEY, json.user.id)
    return json.user
  }

  const e = store.all('employees').find((emp) => emp.email.toLowerCase() === cleanEmail)
  if (!e) throw new Error('No account found for that email address.')
  if (e.status !== 'active') throw new Error('This account has been offboarded. Access is revoked.')
  const savedPasswords = readMap<string>(PASSWORDS_KEY)
  if (savedPasswords[cleanEmail] && savedPasswords[cleanEmail] !== password) {
    throw new Error('Incorrect password. Try again or reset via Forgot password.')
  }
  localStorage.setItem(SESSION_KEY, e.id)
  return e
}
export async function requestPasswordResetOtp(email: string) {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail) throw new Error('Enter your work email address.')

  const api = store.getApiUrl()
  if (api !== null) {
    const res = await fetch(`${api}/api/auth/forgot-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail }),
    })
    const json = (await res.json()) as { email?: string; name?: string; otp?: string; expiresInMinutes?: number; error?: string }
    if (!res.ok || !json.email) throw new Error(json.error || 'Unable to send OTP.')
    return { email: json.email, name: json.name || '', otp: json.otp ?? null, expiresInMinutes: json.expiresInMinutes ?? 10 }
  }

  const e = store.all('employees').find((emp) => emp.email.toLowerCase() === cleanEmail)
  if (!e) throw new Error('No account found for that email address.')
  if (e.status !== 'active') throw new Error('This account has been offboarded. Access is revoked.')
  const otp = String(Math.floor(100000 + Math.random() * 900000))
  const otps = readMap<{ otp: string; expiresAt: number }>(RESET_OTP_KEY)
  otps[cleanEmail] = { otp, expiresAt: Date.now() + 10 * 60_000 }
  localStorage.setItem(RESET_OTP_KEY, JSON.stringify(otps))
  return { email: e.email, name: e.name, otp, expiresInMinutes: 10 }
}
export async function resetPasswordWithOtp(email: string, otp: string, newPassword: string) {
  const cleanEmail = email.trim().toLowerCase()
  const cleanOtp = otp.trim()
  if (!cleanEmail) throw new Error('Enter your work email address.')
  if (!/^\d{6}$/.test(cleanOtp)) throw new Error('Enter the 6-digit OTP sent to your email.')
  if (!newPassword || newPassword.length < 4) throw new Error('New password must be at least 4 characters.')

  const api = store.getApiUrl()
  if (api !== null) {
    const res = await fetch(`${api}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, otp: cleanOtp, newPassword }),
    })
    const json = (await res.json()) as { ok?: boolean; error?: string }
    if (!res.ok || !json.ok) throw new Error(json.error || 'Unable to reset password.')
    return
  }

  const e = store.all('employees').find((emp) => emp.email.toLowerCase() === cleanEmail)
  if (!e) throw new Error('No account found for that email address.')
  if (e.status !== 'active') throw new Error('This account has been offboarded. Access is revoked.')
  const otps = readMap<{ otp: string; expiresAt: number }>(RESET_OTP_KEY)
  const record = otps[cleanEmail]
  if (!record || record.otp !== cleanOtp) throw new Error('Invalid OTP code. Please check your email or request a new code.')
  if (Date.now() > record.expiresAt) throw new Error('This OTP has expired. Request a new one.')
  const savedPasswords = readMap<string>(PASSWORDS_KEY)
  savedPasswords[cleanEmail] = newPassword
  localStorage.setItem(PASSWORDS_KEY, JSON.stringify(savedPasswords))
  delete otps[cleanEmail]
  localStorage.setItem(RESET_OTP_KEY, JSON.stringify(otps))
}
export function logout() {
  localStorage.removeItem(SESSION_KEY)
}
function actor() {
  const u = currentUser()
  return { id: u?.id ?? null, name: u?.name ?? 'System', role: u?.role ?? ('system' as const) }
}

export function audit(entity: string, entity_id: string, action: string, details: Record<string, unknown> = {}) {
  const a = actor()
  const row: AuditLog = {
    id: uid(), entity, entity_id, action, actor_id: a.id, actor_name: a.name, actor_role: a.role, details, at: nowIso(),
  }
  store.upsert('audit', row)
}

export function notify(user_id: string, kind: string, title: string, body: string, link: string) {
  store.upsert('notifications', { id: uid(), user_id, kind, title, body, link, read: false, created_at: nowIso() })
}
function notifyAdmins(kind: string, title: string, body: string, link: string) {
  for (const e of store.all('employees')) if (e.role === 'admin' && e.status === 'active') notify(e.id, kind, title, body, link)
}
export function markAllRead(userId: string) {
  const rows = store.all('notifications').filter((n) => n.user_id === userId && !n.read)
  if (rows.length) store.upsertMany('notifications', rows.map((n) => ({ ...n, read: true })))
}

// ---------- work entries ----------
export type EntryInput = Omit<WorkEntry, 'id' | 'employee_id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_name' | 'updated_by_role'>

export function validateEntry(e: EntryInput): string | null {
  if (!e.project_id && !e.category) return 'Select a project or an internal category.'
  if (e.project_id && !e.stage) return 'Select a stage.'
  const h = Number(e.hours)
  if (!(h > 0)) return 'Enter the time spent.'
  if (h > 8) return 'A single entry can be at most 8 hours.'
  if (Math.round(h * 4) !== h * 4) return 'Minutes must be 0, 15, 30 or 45.'
  if (e.description.length > 150) return 'Description is limited to 150 characters.'
  const link = (e.deliverable_url ?? '').trim()
  if (link && !/^https?:\/\/\S+/i.test(link)) return 'Deliverable proof URL must start with http:// or https://.'
  return null
}

/** Employee-side save. Refuses locked days (employee must use Request Correction). */
export function saveOwnEntry(input: EntryInput, existingId?: string): WorkEntry {
  const u = currentUser()!
  const err = validateEntry(input)
  if (err) throw new Error(err)
  if (input.date < u.join_date) throw new Error('Cannot log work before your join date.')
  if (isDateLocked(input.date)) throw new Error('This week is locked. Use Request Correction instead.')
  const prev = existingId ? store.get('entries', existingId) : undefined
  if (prev && (prev.employee_id !== u.id || isDateLocked(prev.date))) throw new Error('This entry can no longer be edited.')
  if (input.project_id) {
    const assigned = store.all('assignments').some((a) => a.project_id === input.project_id && a.employee_id === u.id)
    const p = store.get('projects', input.project_id)
    if ((!assigned || p?.status !== 'active') && prev?.project_id !== input.project_id) throw new Error('You are not assigned to this project.')
  }
  const now = nowIso()
  const row: WorkEntry = {
    ...input,
    deliverable_url: (input.deliverable_url ?? '').trim(),
    id: prev?.id ?? uid(),
    employee_id: u.id,
    hours: Number(input.hours),
    stage: input.project_id ? input.stage : null,
    category: input.project_id ? null : input.category,
    created_at: prev?.created_at ?? now,
    updated_at: now,
    updated_by: u.id,
    updated_by_name: u.name,
    updated_by_role: 'employee',
  }
  store.upsert('entries', row)
  audit('entry', row.id, prev ? 'updated' : 'created', { date: row.date, hours: row.hours, project: projectLabel(row) })
  return row
}
export function deleteOwnEntry(id: string) {
  const u = currentUser()!
  const e = store.get('entries', id)
  if (!e || e.employee_id !== u.id) return
  if (isDateLocked(e.date)) throw new Error('This week is locked.')
  store.remove('entries', id)
  audit('entry', id, 'deleted', { date: e.date, hours: e.hours, project: projectLabel(e) })
}

/** Admin edit — never restricted by the lock (Section 17); always attributed. */
export function adminSaveEntry(row: WorkEntry, note = 'Modified by Admin') {
  const u = currentUser()!
  const err = validateEntry(row)
  if (err) throw new Error(err)
  const prev = store.get('entries', row.id)
  const next: WorkEntry = {
    ...row,
    deliverable_url: (row.deliverable_url ?? '').trim(),
    hours: Number(row.hours),
    stage: row.project_id ? row.stage : null,
    category: row.project_id ? null : row.category,
    created_at: prev?.created_at ?? nowIso(),
    updated_at: nowIso(),
    updated_by: u.id,
    updated_by_name: u.name,
    updated_by_role: 'admin',
  }
  store.upsert('entries', next)
  const changes: Record<string, unknown> = {}
  if (prev) {
    for (const k of ['employee_id', 'date', 'project_id', 'category', 'stage', 'hours', 'description', 'location', 'deliverable', 'deliverable_url'] as const) {
      if ((prev[k] ?? '') !== (next[k] ?? '')) changes[k] = { from: prev[k], to: next[k] }
    }
  }
  audit('entry', next.id, prev ? (prev.employee_id !== next.employee_id || prev.project_id !== next.project_id ? 'reassigned' : 'updated') : 'created', {
    note: `${note} — ${u.name}`, locked: isDateLocked(next.date), changes,
  })
  return next
}
export function adminDeleteEntry(id: string) {
  const e = store.get('entries', id)
  if (!e) return
  store.remove('entries', id)
  audit('entry', id, 'deleted', { note: `Deleted by Admin — ${actor().name}`, date: e.date, hours: e.hours, employee: empName(e.employee_id) })
}

// ---------- daily check-ins & nudges ----------
export function saveCheckIn(input: {
  project_id: string | null
  stage: string | null
  mode: Location
  focus: string
  blocker: string
  date?: string
}): DailyCheckIn {
  const u = currentUser()!
  const focus = input.focus.trim()
  const blocker = input.blocker.trim()
  if (!focus) throw new Error('Share a short focus note for today.')
  if (focus.length > 160) throw new Error('Focus note is limited to 160 characters.')
  if (blocker.length > 160) throw new Error('Blocker note is limited to 160 characters.')
  const d = input.date ?? today()
  const row: DailyCheckIn = {
    id: `ci_${u.id}_${d}`,
    employee_id: u.id,
    date: d,
    project_id: input.project_id,
    stage: input.project_id ? input.stage : null,
    mode: input.mode,
    focus,
    blocker,
    updated_at: nowIso(),
  }
  store.upsert('checkins', row)
  audit('checkin', row.id, 'checked_in', { date: d, mode: input.mode, project_id: input.project_id, blocker: Boolean(blocker) })
  if (blocker) {
    notifyAdmins('checkin', 'Blocker flagged in check-in', `${u.name} flagged a blocker: ${blocker}`, '/admin')
  }
  return row
}

export function nudgeEmployee(employeeId: string, note?: string) {
  const u = currentUser()!
  if (u.role !== 'admin') throw new Error('Only Admin can send reminders.')
  const emp = store.get('employees', employeeId)
  if (!emp || emp.status !== 'active') throw new Error('Employee is not active.')
  const msg = (note ?? '').trim() || "Please submit today's morning check-in and work log before cutoff."
  notify(employeeId, 'reminder', 'Ops log reminder', msg, '/add')
  audit('reminder', employeeId, 'nudged', { by: u.name, note: msg })
}

// ---------- project tasks (kanban) ----------
export function saveTask(input: {
  id?: string
  project_id: string
  stage: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assignee_id: string | null
  due_date: string | null
}): WorkTask {
  const title = input.title.trim()
  if (!title) throw new Error('Task title is required.')
  if (title.length > 120) throw new Error('Task title is limited to 120 characters.')
  const prev = input.id ? store.get('tasks', input.id) : undefined
  const now = nowIso()
  const row: WorkTask = {
    id: prev?.id ?? uid(),
    code: prev?.code ?? nextCode('TSK-', store.all('tasks').map((x) => x.code), 3, 100),
    project_id: input.project_id,
    stage: input.stage,
    title,
    description: input.description.trim(),
    status: input.status,
    priority: input.priority,
    assignee_id: input.assignee_id,
    due_date: input.due_date || null,
    created_at: prev?.created_at ?? now,
    updated_at: now,
  }
  store.upsert('tasks', row)
  audit('task', row.id, prev ? 'updated' : 'created', { code: row.code, project_id: row.project_id, status: row.status })
  return row
}

export function moveTask(id: string, status: TaskStatus) {
  const t = store.get('tasks', id)
  if (!t || t.status === status) return t ?? null
  const next: WorkTask = { ...t, status, updated_at: nowIso() }
  store.upsert('tasks', next)
  audit('task', id, 'moved', { code: next.code, from: t.status, to: status })
  return next
}

export function deleteTask(id: string) {
  const t = store.get('tasks', id)
  if (!t) return
  store.remove('tasks', id)
  audit('task', id, 'deleted', { code: t.code, title: t.title })
}

// ---------- leave ----------
export function applyLeave(input: Pick<LeaveRequest, 'type' | 'start_date' | 'end_date' | 'session' | 'reason' | 'notes'>) {
  const u = currentUser()!
  const s = settings()
  const end = input.type === 'Multiple Days' ? input.end_date : input.start_date
  if (!input.start_date) throw new Error('Select a start date.')
  if (end < input.start_date) throw new Error('End date must be on or after the start date.')
  const earliest = new Date()
  earliest.setDate(earliest.getDate() - s.retro_leave_days)
  const earliestStr = earliest.toISOString().slice(0, 10)
  if (input.start_date < earliestStr) throw new Error(`Leave can be requested at most ${s.retro_leave_days} days in the past.`)
  if (input.start_date < today() && !input.notes.trim()) throw new Error('Retroactive leave needs an explanatory note.')
  if (input.reason === 'Other' && !input.notes.trim()) throw new Error('Notes are required when the reason is Other.')
  if (input.notes.length > 250) throw new Error('Notes are limited to 250 characters.')
  const clash = store.all('leaves').find((l) => l.employee_id === u.id && l.status !== 'Rejected' && l.start_date <= end && l.end_date >= input.start_date)
  if (clash) throw new Error(`These dates overlap an existing ${clash.status.toLowerCase()} leave request (${fmtRange(clash.start_date, clash.end_date)}).`)
  const row: LeaveRequest = {
    id: uid(), employee_id: u.id, type: input.type, start_date: input.start_date, end_date: end,
    session: input.type === 'Half Day' ? input.session ?? 'AM' : null, reason: input.reason, notes: input.notes.trim(),
    status: 'Pending', admin_comment: '', decided_by: null, decided_at: null, created_at: nowIso(),
  }
  store.upsert('leaves', row)
  audit('leave', row.id, 'submitted', { type: row.type, dates: fmtRange(row.start_date, row.end_date) })
  notifyAdmins('leave', 'New leave request', `${u.name} requested ${row.type.toLowerCase()} leave (${fmtRange(row.start_date, end)}).`, '/admin/leave')
  return row
}
export function cancelLeave(id: string) {
  const l = store.get('leaves', id)
  if (!l || l.status !== 'Pending') throw new Error('Only pending requests can be cancelled.')
  store.remove('leaves', id)
  audit('leave', id, 'cancelled by employee', {})
}
export function decideLeave(id: string, approve: boolean, comment: string) {
  const l = store.get('leaves', id)
  if (!l || l.status !== 'Pending') return
  const u = currentUser()!
  store.upsert('leaves', { ...l, status: approve ? 'Approved' : 'Rejected', admin_comment: comment.trim(), decided_by: u.id, decided_at: nowIso() })
  audit('leave', id, approve ? 'approved' : 'rejected', { comment })
  notify(l.employee_id, 'leave', `Leave ${approve ? 'approved' : 'rejected'}`, `Your leave for ${fmtRange(l.start_date, l.end_date)} was ${approve ? 'approved' : 'rejected'}${comment ? ': ' + comment : '.'}`, '/leave/history')
}

// ---------- corrections ----------
export function requestCorrection(input: { kind: CorrectionRequest['kind']; entry_id: string | null; date: string; proposed: CorrectionProposal | null; reason: string }) {
  const u = currentUser()!
  if (!input.reason.trim()) throw new Error('Please describe why this correction is needed.')
  const entry = input.entry_id ? store.get('entries', input.entry_id) : undefined
  const original: CorrectionProposal | null = entry
    ? { project_id: entry.project_id, category: entry.category, stage: entry.stage, hours: entry.hours, description: entry.description, deliverable: entry.deliverable, location: entry.location }
    : null
  if (input.proposed) {
    const err = validateEntry({ ...input.proposed, date: input.date, stage_completed: false })
    if (err) throw new Error(err)
  }
  const row: CorrectionRequest = {
    id: uid(), employee_id: u.id, entry_id: input.entry_id, kind: input.kind, date: input.date, original, proposed: input.proposed,
    reason: input.reason.trim(), status: 'Pending', admin_comment: '', decided_by: null, decided_at: null, created_at: nowIso(),
  }
  store.upsert('corrections', row)
  audit('correction', row.id, 'requested', { kind: row.kind, date: row.date })
  notifyAdmins('correction', 'New correction request', `${u.name} requested a correction for ${fmtDate(row.date, true)}.`, '/admin/corrections')
  return row
}
export function decideCorrection(id: string, approve: boolean, comment: string, override?: CorrectionProposal | null) {
  const c = store.get('corrections', id)
  if (!c || c.status !== 'Pending') return
  const u = currentUser()!
  if (approve) {
    const p = override ?? c.proposed
    if (c.kind === 'delete' && c.entry_id) {
      adminDeleteEntry(c.entry_id)
    } else if (p) {
      const existing = c.entry_id ? store.get('entries', c.entry_id) : undefined
      const base: WorkEntry = existing ?? {
        id: uid(), employee_id: c.employee_id, date: c.date, project_id: null, category: null, stage: null, hours: 0,
        description: '', location: '', deliverable: '', stage_completed: false, created_at: nowIso(), updated_at: nowIso(),
        updated_by: null, updated_by_name: null, updated_by_role: null,
      }
      adminSaveEntry({ ...base, ...p }, 'Correction approved by Admin')
    }
  }
  store.upsert('corrections', { ...c, status: approve ? 'Approved' : 'Rejected', admin_comment: comment.trim(), decided_by: u.id, decided_at: nowIso(), proposed: override ?? c.proposed })
  audit('correction', id, approve ? 'approved' : 'rejected', { comment })
  notify(c.employee_id, 'correction', `Correction ${approve ? 'approved' : 'rejected'}`, `Your correction for ${fmtDate(c.date, true)} was ${approve ? 'approved and applied' : 'rejected'}${comment ? ': ' + comment : '.'}`, `/day/${c.date}`)
}

// ---------- helpdesk ----------
export function createTicket(input: Pick<Ticket, 'category' | 'subject' | 'description' | 'screenshot'>) {
  const u = currentUser()!
  if (!input.subject.trim()) throw new Error('Subject is required.')
  if (input.subject.length > 100) throw new Error('Subject is limited to 100 characters.')
  if (!input.description.trim()) throw new Error('Description is required.')
  if (input.description.length > 1000) throw new Error('Description is limited to 1000 characters.')
  const now = nowIso()
  const t: Ticket = {
    id: uid(), code: nextCode('HD-', store.all('tickets').map((x) => x.code), 4, 1000), employee_id: u.id,
    category: input.category, subject: input.subject.trim(), description: input.description.trim(), screenshot: input.screenshot,
    status: 'Open', priority: 'Medium', assigned_to: null, created_at: now, updated_at: now, resolved_at: null, closed_at: null,
  }
  store.upsert('tickets', t)
  audit('ticket', t.id, 'created', { code: t.code })
  notifyAdmins('ticket', `New ticket ${t.code}`, `${u.name}: ${t.subject}`, `/admin/helpdesk/${t.id}`)
  return t
}
export function addTicketMessage(ticketId: string, body: string, internal = false) {
  const u = currentUser()!
  const t = store.get('tickets', ticketId)
  if (!t || !body.trim()) return
  if (body.length > 1000) throw new Error('Message is too long.')
  store.upsert('ticket_messages', { id: uid(), ticket_id: ticketId, author_id: u.id, author_name: u.name, author_role: u.role, body: body.trim(), internal, created_at: nowIso() })
  store.upsert('tickets', { ...t, updated_at: nowIso() })
  audit('ticket', ticketId, internal ? 'internal note' : u.role === 'admin' ? 'responded' : 'commented', {})
  if (!internal) {
    if (u.role === 'admin') notify(t.employee_id, 'ticket', `Reply on ${t.code}`, body.trim().slice(0, 120), `/helpdesk/${t.id}`)
    else if (t.assigned_to) notify(t.assigned_to, 'ticket', `${u.name} commented on ${t.code}`, body.trim().slice(0, 120), `/admin/helpdesk/${t.id}`)
    else notifyAdmins('ticket', `${u.name} commented on ${t.code}`, body.trim().slice(0, 120), `/admin/helpdesk/${t.id}`)
  }
}
export function setTicketStatus(ticketId: string, status: TicketStatus) {
  const u = currentUser()!
  const t = store.get('tickets', ticketId)
  if (!t || t.status === status) return
  if (u.role !== 'admin') {
    if (!(t.status === 'Resolved' && status === 'Open')) throw new Error('Only resolved tickets can be reopened.')
  }
  const now = nowIso()
  store.upsert('tickets', {
    ...t, status, updated_at: now,
    resolved_at: status === 'Resolved' ? now : status === 'Open' || status === 'In Progress' ? null : t.resolved_at,
    closed_at: status === 'Closed' ? now : null,
  })
  audit('ticket', ticketId, `status → ${status}`, { from: t.status })
  if (u.role === 'admin') notify(t.employee_id, 'ticket', `${t.code} is now ${status}`, t.subject, `/helpdesk/${t.id}`)
  else notifyAdmins('ticket', `${t.code} reopened`, `${u.name} reopened: ${t.subject}`, `/admin/helpdesk/${t.id}`)
}
export function updateTicket(ticketId: string, patch: Partial<Pick<Ticket, 'assigned_to' | 'priority'>>) {
  const t = store.get('tickets', ticketId)
  if (!t) return
  store.upsert('tickets', { ...t, ...patch, updated_at: nowIso() })
  audit('ticket', ticketId, patch.assigned_to !== undefined ? `assigned to ${empName(patch.assigned_to)}` : `priority → ${patch.priority}`, {})
}
export function saveFaq(f: Omit<Faq, 'created_at' | 'updated_at'> & { created_at?: string }) {
  if (!f.question.trim() || !f.answer.trim()) throw new Error('Question and answer are required.')
  const now = nowIso()
  store.upsert('faqs', { ...f, question: f.question.trim(), answer: f.answer.trim(), created_at: f.created_at ?? now, updated_at: now })
  audit('faq', f.id, 'saved', { question: f.question })
}
export function deleteFaq(id: string) {
  store.remove('faqs', id)
  audit('faq', id, 'deleted', {})
}

// ---------- recognition ----------
export function sendApplause(employee_id: string, message: string, badge: string | null) {
  const u = currentUser()!
  if (!message.trim()) throw new Error('A short applause message is required.')
  if (message.length > 150) throw new Error('Message is limited to 150 characters.')
  const emp = store.get('employees', employee_id)
  if (!emp || emp.status !== 'active') throw new Error('Select an active employee.')
  const row: Applause = { id: uid(), employee_id, from_id: u.id, from_name: u.name, message: message.trim(), badge, created_at: nowIso() }
  store.upsert('applause', row)
  audit('applause', row.id, badge ? `badge awarded: ${badge}` : 'applause sent', { to: emp.name })
  notify(employee_id, 'applause', badge ? `You received the “${badge}” badge` : 'You received applause 👏', message.trim(), '/achievements')
}

// ---------- employees ----------
export function saveEmployee(e: Partial<Employee> & { name: string; email: string }) {
  if (!e.name.trim()) throw new Error('Name is required.')
  const prev = e.id ? store.get('employees', e.id) : undefined
  const row: Employee = {
    id: prev?.id ?? uid(),
    code: prev?.code ?? nextCode('EMP', store.all('employees').map((x) => x.code), 3, 0),
    name: e.name.trim(),
    email: e.email.trim(),
    role: e.role ?? prev?.role ?? 'employee',
    status: prev?.status ?? 'active',
    default_location: e.default_location ?? prev?.default_location ?? settings().default_location,
    location_editable: e.location_editable ?? prev?.location_editable ?? false,
    join_date: e.join_date ?? prev?.join_date ?? today(),
    offboarded_at: prev?.offboarded_at ?? null,
    created_at: prev?.created_at ?? nowIso(),
  }
  store.upsert('employees', row)
  audit('employee', row.id, prev ? 'updated' : 'created', { name: row.name })
  return row
}
export function offboardEmployee(id: string) {
  const e = store.get('employees', id)
  if (!e || e.status === 'offboarded') return
  store.upsert('employees', { ...e, status: 'offboarded', offboarded_at: nowIso() })
  for (const a of store.all('assignments').filter((a) => a.employee_id === id)) store.remove('assignments', a.id)
  audit('employee', id, 'offboarded', { name: e.name })
}
export function updateOwnLocation(loc: string) {
  const u = currentUser()!
  if (!u.location_editable) throw new Error('Your work location is set by Admin.')
  store.upsert('employees', { ...u, default_location: loc })
  audit('employee', u.id, 'default location changed', { to: loc })
}

export function updateOwnProfile(patch: { name: string; email: string; phone?: string; title?: string; avatar_url?: string }) {
  const u = currentUser()!
  const cleanName = patch.name.trim()
  const cleanEmail = patch.email.trim().toLowerCase()
  if (!cleanName) throw new Error('Full name is required.')
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid work email address.')
  const duplicate = store.all('employees').find((e) => e.id !== u.id && e.email.toLowerCase() === cleanEmail)
  if (duplicate) throw new Error('That email address is already assigned to another team member.')

  const oldEmail = u.email.toLowerCase()
  if (oldEmail !== cleanEmail) {
    const savedPasswords = readMap<string>(PASSWORDS_KEY)
    if (savedPasswords[oldEmail]) {
      savedPasswords[cleanEmail] = savedPasswords[oldEmail]
      delete savedPasswords[oldEmail]
      localStorage.setItem(PASSWORDS_KEY, JSON.stringify(savedPasswords))
    }
  }

  store.upsert('employees', {
    ...u,
    name: cleanName,
    email: cleanEmail,
    phone: patch.phone?.trim() || undefined,
    title: patch.title?.trim() || undefined,
    avatar_url: patch.avatar_url !== undefined ? (patch.avatar_url || undefined) : u.avatar_url,
  })
  audit('employee', u.id, 'profile updated', { name: cleanName, email: cleanEmail })
}

export async function changeOwnPassword(currentPassword: string, newPassword: string) {
  const u = currentUser()!
  const email = u.email.toLowerCase()
  if (!newPassword || newPassword.length < 4) throw new Error('New password must be at least 4 characters.')
  const api = store.getApiUrl()
  if (api !== null) {
    const res = await fetch(`${api}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, currentPassword, newPassword }),
    })
    const json = (await res.json()) as { ok?: boolean; error?: string }
    if (!res.ok || !json.ok) throw new Error(json.error || 'Password update failed.')
    audit('employee', u.id, 'password changed', {})
    return
  }
  const savedPasswords = readMap<string>(PASSWORDS_KEY)
  if (savedPasswords[email] && savedPasswords[email] !== currentPassword) {
    throw new Error('Current password is incorrect.')
  }
  savedPasswords[email] = newPassword
  localStorage.setItem(PASSWORDS_KEY, JSON.stringify(savedPasswords))
  audit('employee', u.id, 'password changed', {})
}

// ---------- custom work tracker sheets ----------
export function saveWorkSheet(sheet: Omit<WorkSheet, 'id' | 'owner_id' | 'owner_name' | 'public_token' | 'created_at' | 'updated_at'> & { id?: string; public_token?: string }) {
  const u = currentUser()!
  const title = sheet.title.trim()
  if (!title) throw new Error('Sheet title is required.')
  if (sheet.columns.length === 0) throw new Error('Add at least one column.')
  const existing = sheet.id ? store.get('sheets', sheet.id) : undefined
  const isOwnerOrAdmin = !existing || existing.owner_id === u.id || u.role === 'admin'
  if (existing && !isOwnerOrAdmin && !existing.allow_team_edit) {
    throw new Error('Only the sheet author (or Admin) has permission to edit this sheet.')
  }

  const rawSlug = (sheet.public_token ?? existing?.public_token ?? `pub_${Math.random().toString(36).slice(2, 10)}`)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!rawSlug || rawSlug.length < 3) throw new Error('Share link slug must be at least 3 characters.')
  const duplicateSlug = store.all('sheets').find((s) => s.id !== existing?.id && s.public_token === rawSlug)
  if (duplicateSlug) throw new Error('That share link name is already used by another sheet.')

  const now = nowIso()
  const row: WorkSheet = {
    id: existing?.id ?? uid(),
    title,
    project_id: sheet.project_id ?? null,
    owner_id: existing?.owner_id ?? u.id,
    owner_name: existing?.owner_name ?? u.name,
    columns: sheet.columns,
    rows: sheet.rows,
    is_public: isOwnerOrAdmin ? sheet.is_public : (existing?.is_public ?? false),
    public_token: isOwnerOrAdmin ? rawSlug : (existing?.public_token ?? rawSlug),
    resource_url: sheet.resource_url !== undefined ? (sheet.resource_url.trim() || undefined) : existing?.resource_url,
    resource_label: sheet.resource_label !== undefined ? (sheet.resource_label.trim() || undefined) : existing?.resource_label,
    allow_team_edit: isOwnerOrAdmin ? Boolean(sheet.allow_team_edit ?? existing?.allow_team_edit) : Boolean(existing?.allow_team_edit),
    created_at: existing?.created_at ?? now,
    updated_at: now,
  }
  store.upsert('sheets', row)
  audit('sheet', row.id, existing ? 'sheet updated' : 'sheet created', { title: row.title, is_public: row.is_public })
  return row
}

export function deleteWorkSheet(id: string) {
  const u = currentUser()!
  const existing = store.get('sheets', id)
  if (!existing) return
  if (u.role !== 'admin' && existing.owner_id !== u.id) {
    throw new Error('Only the sheet creator or Admin can delete this sheet.')
  }
  store.remove('sheets', id)
  audit('sheet', id, 'sheet deleted', { title: existing.title })
}

// ---------- projects ----------
export function saveProject(p: Omit<Project, 'id' | 'code' | 'created_at' | 'status' | 'archived_at' | 'report'> & { id?: string }) {
  if (!p.name.trim()) throw new Error('Project name is required.')
  if (p.name.length > 100) throw new Error('Project name is limited to 100 characters.')
  if (!(p.allocated_hours > 0)) throw new Error('Allocated hours must be greater than 0.')
  if (p.start_date && p.end_date && p.end_date < p.start_date) throw new Error('End date must be on or after the start date.')
  if (!p.template_id) throw new Error('Select a stage template.')
  const prev = p.id ? store.get('projects', p.id) : undefined
  const row: Project = {
    ...p,
    id: prev?.id ?? uid(),
    code: prev?.code ?? nextCode('DF-', store.all('projects').map((x) => x.code), 3, 0),
    name: p.name.trim(),
    client_name: (p.client_name ?? '').trim(),
    billable: p.billable ?? true,
    status: prev?.status ?? 'active',
    archived_at: prev?.archived_at ?? null,
    report: prev?.report ?? null,
    created_at: prev?.created_at ?? nowIso(),
  }
  store.upsert('projects', row)
  audit('project', row.id, prev ? 'updated' : 'created', { code: row.code, allocated: row.allocated_hours })
  return row
}

export function buildReport(p: Project): ProjectReport {
  const es = store.all('entries').filter((e) => e.project_id === p.id)
  const used = sumH(es)
  const months = hoursByKey(es, (e) => e.date.slice(0, 7)).sort((a, b) => a.key.localeCompare(b.key))
  const dates = es.map((e) => e.date).sort()
  const byEmp = hoursByKey(es, (e) => e.employee_id).map((x) => ({ name: empName(x.key), hours: x.hours }))
  const deliverables = es.filter((e) => e.deliverable.trim() || e.deliverable_url?.trim()).sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, employee: empName(e.employee_id), text: e.deliverable || e.deliverable_url || '', url: e.deliverable_url || '' }))
  const stagesDone = new Set(es.filter((e) => e.stage_completed && e.stage).map((e) => e.stage))
  return {
    generated_at: nowIso(),
    allocated: p.allocated_hours,
    used,
    remaining: Math.max(0, p.allocated_hours - used),
    overrun: Math.max(0, used - p.allocated_hours),
    health_at_archive: healthOf({ ...p, status: 'active' }, used),
    people: byEmp.length,
    by_stage: hoursByKey(es, (e) => e.stage ?? 'Other').map((x) => ({ name: x.key, hours: x.hours })),
    by_employee: byEmp,
    by_month: months.map((m) => ({ label: m.key, hours: m.hours })),
    deliverables,
    first_entry: dates[0] ?? null,
    last_entry: dates[dates.length - 1] ?? null,
    summary: es.length
      ? `${byEmp.length} team member(s) logged ${used}h of ${p.allocated_hours}h allocated across ${new Set(es.map((e) => e.stage)).size} stage(s); ${stagesDone.size} stage(s) marked complete and ${deliverables.length} deliverable(s) recorded.`
      : 'No data recorded for this project.',
  }
}
export function archiveProject(id: string) {
  const p = store.get('projects', id)
  if (!p || p.status === 'archived') return
  const report = buildReport(p)
  store.upsert('projects', { ...p, status: 'archived', archived_at: nowIso(), report })
  audit('project', id, 'archived', { code: p.code, used: report.used })
}

// ---------- templates ----------
export function saveTemplate(t: StageTemplate) {
  if (!t.name.trim()) throw new Error('Template name is required.')
  if (store.all('templates').some((x) => x.id !== t.id && x.name.trim().toLowerCase() === t.name.trim().toLowerCase())) throw new Error('Template name must be unique.')
  const names = t.stages.map((s) => s.name.trim()).filter(Boolean)
  if (!names.length) throw new Error('A template needs at least one stage.')
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) throw new Error('Stage names must be unique within the template.')
  store.upsert('templates', { ...t, name: t.name.trim(), stages: t.stages.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim(), days: s.days })) })
  audit('template', t.id, 'saved', { name: t.name })
}
export function deleteTemplate(id: string) {
  const users = store.all('projects').filter((p) => p.template_id === id && p.status === 'active')
  if (users.length) throw new Error(`In use by active project(s): ${users.map((p) => p.code).join(', ')}`)
  const t = store.get('templates', id)
  if (t?.is_default) throw new Error('The default template cannot be deleted.')
  store.remove('templates', id)
  audit('template', id, 'deleted', { name: t?.name })
}

// ---------- assignments ----------
export function setAssignments(projectId: string, employeeIds: string[]) {
  const cur = store.all('assignments').filter((a) => a.project_id === projectId)
  const want = new Set(employeeIds)
  for (const a of cur) if (!want.has(a.employee_id)) {
    store.remove('assignments', a.id)
    audit('assignment', a.id, 'unassigned', { project: store.get('projects', projectId)?.code, employee: empName(a.employee_id) })
  }
  const have = new Set(cur.map((a) => a.employee_id))
  for (const id of employeeIds) if (!have.has(id)) {
    const row = { id: uid(), project_id: projectId, employee_id: id, created_at: nowIso() }
    store.upsert('assignments', row)
    audit('assignment', row.id, 'assigned', { project: store.get('projects', projectId)?.code, employee: empName(id) })
    notify(id, 'assignment', 'New project assignment', `You can now log time on ${store.get('projects', projectId)?.code} — ${store.get('projects', projectId)?.name}.`, '/add')
  }
}

// ---------- settings ----------
export function saveSettings(s: OrgSettings) {
  if (!s.locations.length) throw new Error('At least one work location must remain.')
  store.upsert('settings', { ...s, updated_at: nowIso() })
  audit('settings', 'org', 'updated', { cutoff: `${s.cutoff_day} ${s.cutoff_time}` })
}
export function extendCutoff(ws: string, untilIso: string, reason: string) {
  const u = currentUser()!
  if (new Date(untilIso) <= new Date()) throw new Error('The new deadline must be in the future.')
  const row = { id: uid(), week_start: weekStart(ws), until: untilIso, reason, created_by: u.id, created_at: nowIso() }
  store.upsert('cutoff_extensions', row)
  audit('cutoff', row.id, 'extended', { week: row.week_start, until: untilIso, reason })
  for (const e of store.all('employees')) if (e.role === 'employee' && e.status === 'active')
    notify(e.id, 'lock', 'Weekly cutoff extended', `The week of ${fmtDate(row.week_start, true)} is open for edits until ${new Date(untilIso).toLocaleString()}.`, '/week')
}

export { projectUsed }
