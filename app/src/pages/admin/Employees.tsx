import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus, Search, UserMinus, Clock, BarChart3, CalendarDays, Link2, Trophy, CheckCircle2, MapPin, ShieldCheck, Eye } from 'lucide-react'
import { Avatar, Button, Card, Confirm, Empty, Field, Info, Input, Page, Pill, Select, Toggle, cx, run, usePaged, useStore } from '../../ui/kit'
import { currentUser, offboardEmployee, saveEmployee } from '../../lib/actions'
import { addDays, fmtDate, timeAgo, today, weekStart } from '../../lib/dates'
import { assignedProjects, entriesOf, fmtH, leaveDays, missingDays, settings, sumH } from '../../lib/logic'

type EmpFilter = 'all' | 'active' | 'missing' | 'offboarded'

export function EmployeesList() {
  const store = useStore()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const onlyMissing = sp.get('missing') === '1'
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<EmpFilter>(onlyMissing ? 'missing' : 'active')
  const [off, setOff] = useState<string | null>(null)
  const ws = weekStart(today())
  const lastWeek = addDays(ws, -7)

  const allEmps = store.all('employees').filter((e) => e.role === 'employee')
  const missingSet = new Set(allEmps.filter((e) => e.status === 'active' && missingDays(e, lastWeek).length > 0).map((e) => e.id))

  const rows = allEmps
    .filter((e) => {
      if (status === 'active') return e.status === 'active'
      if (status === 'offboarded') return e.status === 'offboarded'
      if (status === 'missing') return missingSet.has(e.id)
      return true
    })
    .filter((e) => (e.name + e.code + e.email).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.code.localeCompare(b.code))

  const { slice, pager } = usePaged(rows, 10)
  const counts = new Map<string, number>()
  for (const a of store.all('assignments')) counts.set(a.employee_id, (counts.get(a.employee_id) || 0) + 1)

  const statCounts = {
    all: allEmps.length,
    active: allEmps.filter((e) => e.status === 'active').length,
    missing: missingSet.size,
    offboarded: allEmps.filter((e) => e.status === 'offboarded').length,
  }

  const pillCls = (f: EmpFilter, active: boolean) => {
    if (!active) return 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]'
    if (f === 'active') return 'border-[var(--emerald)]/40 bg-[var(--high-bg)] text-[var(--high-fg)] font-semibold'
    if (f === 'missing') return 'border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)] font-semibold'
    if (f === 'offboarded') return 'border-[var(--border-hover)] bg-[var(--tile)] text-[var(--ink)] font-semibold'
    return 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] font-semibold'
  }

  return (
    <Page
      title="Employees"
      subtitle={status === 'missing' ? 'Showing employees with missing entries last week' : 'Manage your team members, locations, and onboarding'}
      actions={
        <Button type="button" size="sm" variant="primary" icon={<Plus size={15} />} onClick={() => nav('/admin/employees/new')}>
          Add Employee
        </Button>
      }
    >
      <div className="space-y-4">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Total Team</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--ink)]">{statCounts.all}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Active Members</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--high-fg)]">{statCounts.active}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Missing Logs</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--low-fg)]">{statCounts.missing}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Offboarded</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--muted)]">{statCounts.offboarded}</div>
          </div>
        </div>

        {/* Search & Filter Pills */}
        <Card className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter employees by status">
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'missing', label: 'Missing' },
                { value: 'offboarded', label: 'Offboarded' },
              ] as const
            ).map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={status === f.value}
                onClick={() => setStatus(f.value)}
                className={cx('inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-xs transition', pillCls(f.value, status === f.value))}
              >
                <span>{f.label}</span>
                <span className="font-mono-num opacity-80">({statCounts[f.value]})</span>
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <Input
              aria-label="Search employees by name, Employee ID, or email"
              className="pl-9"
              placeholder="Search name or Employee ID..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </Card>

        {/* 2-Column Employee Grid */}
        {slice.length === 0 ? (
          <Card>
            <Empty title="No employees match" text="Try clearing your search or choosing another status filter." />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {slice.map((e) => {
              const isMissing = missingSet.has(e.id)
              return (
                <Card key={e.id} className="flex flex-col justify-between gap-3 transition hover:border-[var(--border-hover)]">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => nav(`/admin/employees/${e.id}`)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none"
                    >
                      <Avatar name={e.name} size={42} />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-semibold text-[var(--ink)]">{e.name}</span>
                        <span className="block truncate text-xs text-[var(--muted)]">
                          <span className="font-mono-num font-semibold">{e.code}</span> · {counts.get(e.id) || 0} project(s) · {e.default_location}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Pill>{e.status === 'active' ? 'Active' : 'Offboarded'}</Pill>
                      {isMissing && (
                        <span className="inline-flex h-6 items-center rounded-[8px] border border-[var(--low-border)] bg-[var(--low-bg)] px-2 text-xs font-semibold text-[var(--low-fg)]">
                          Missing Logs
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" size="sm" variant="outline" icon={<Eye size={14} />} onClick={() => nav(`/admin/employees/${e.id}`)}>
                        View Profile
                      </Button>
                      <Button type="button" size="sm" variant="secondary" icon={<Clock size={14} />} onClick={() => nav(`/admin/hours?emp=${e.id}`)}>
                        Entries
                      </Button>
                    </div>
                    {e.status === 'active' && (
                      <Button type="button" size="sm" variant="danger" icon={<UserMinus size={14} />} onClick={() => setOff(e.id)}>
                        Offboard
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
        {pager}
      </div>

      <Confirm
        open={!!off}
        title="Offboard employee?"
        danger
        confirmLabel="Offboard"
        onClose={() => setOff(null)}
        text="Login access is revoked immediately. Historical entries remain intact and attributed. This can't be undone — a returning employee gets a new record."
        onConfirm={() => {
          run(() => offboardEmployee(off!), 'Employee offboarded')
          setOff(null)
        }}
      />
    </Page>
  )
}

export function EmployeeDetail() {
  const store = useStore()
  const { id = 'new' } = useParams()
  const nav = useNavigate()
  const isNew = id === 'new'
  const e = isNew ? undefined : store.get('employees', id)
  const s = settings()
  const [name, setName] = useState(e?.name ?? '')
  const [email, setEmail] = useState(e?.email ?? '')
  const [loc, setLoc] = useState(e?.default_location ?? s.default_location)
  const [editable, setEditable] = useState(e?.location_editable ?? false)
  const [join, setJoin] = useState(e?.join_date ?? today())
  const [off, setOff] = useState(false)
  if (!isNew && !e) {
    return (
      <Page title="Employee" back>
        <Empty title="Employee not found" />
      </Page>
    )
  }

  const save = () => {
    let newId = ''
    const ok = run(
      () => {
        newId = saveEmployee({ id: e?.id, name, email, default_location: loc, location_editable: editable, join_date: join }).id
      },
      isNew ? 'Employee added' : 'Profile saved',
    )
    if (ok && isNew) nav(`/admin/employees/${newId}`, { replace: true })
  }

  const activeCount = store.all('employees').filter((x) => x.role === 'employee' && x.status === 'active').length
  const activeProjectsCount = store.all('projects').filter((p) => p.status === 'active').length

  const form = (
    <Card title={isNew ? 'Employee Profile Details' : 'Edit Profile'} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Name" required>
          <Input value={name} placeholder="Full name" onChange={(x) => setName(x.target.value)} disabled={e?.status === 'offboarded'} />
        </Field>
        <Field label="Email">
          <Input type="email" placeholder="name@company.com" value={email} onChange={(x) => setEmail(x.target.value)} disabled={e?.status === 'offboarded'} />
        </Field>
        <Field label="Employee ID" hint="System-assigned and immutable">
          <Input className="font-mono-num" value={e?.code ?? 'Auto-generated on save'} disabled />
        </Field>
        <Field label="Join Date" required>
          <Input type="date" value={join} onChange={(x) => setJoin(x.target.value)} disabled={e?.status === 'offboarded'} />
        </Field>
        <Field label="Default Location" required className="md:col-span-2">
          <Select value={loc} onChange={(x) => setLoc(x.target.value)} disabled={e?.status === 'offboarded'}>
            {[...new Set([...s.locations, loc])].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] px-3.5 py-3">
        <span className="text-sm">
          <b className="text-[var(--ink)]">Location editable by employee</b>
          <span className="block text-xs text-[var(--muted)]">Off = fixed by Admin</span>
        </span>
        <Toggle checked={editable} onChange={setEditable} disabled={e?.status === 'offboarded'} />
      </div>

      {e?.status !== 'offboarded' && (
        <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-soft)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          {isNew ? (
            <Button type="button" variant="outline" onClick={() => nav('/admin/employees')}>
              Cancel
            </Button>
          ) : (
            <span className="text-xs text-[var(--muted)]">Changes apply immediately across timesheets.</span>
          )}
          <Button type="button" variant="success" size="lg" icon={<CheckCircle2 size={16} />} onClick={save}>
            {isNew ? 'Add Employee' : 'Save Profile'}
          </Button>
        </div>
      )}
    </Card>
  )

  if (isNew || !e) {
    return (
      <Page title="Add Employee" subtitle="Create a new team member profile and configure work location permissions" back="/admin/employees">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">{form}</div>
          <div className="space-y-4 lg:col-span-5">
            <Card
              title={
                <span className="flex items-center gap-2">
                  <MapPin size={17} className="text-[var(--brand-btn)]" />
                  <span>Role, Location &amp; Quick Stats</span>
                </span>
              }
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3">
                  <div className="text-xs text-[var(--muted)]">Active Team</div>
                  <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--ink)]">{activeCount}</div>
                </div>
                <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3">
                  <div className="text-xs text-[var(--muted)]">Active Projects</div>
                  <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--ink)]">{activeProjectsCount}</div>
                </div>
              </div>

              <div className="space-y-2.5 rounded-[12px] border border-[var(--border-soft)] bg-[var(--panel)] p-3.5 text-xs text-[var(--muted)]">
                <div className="flex items-start gap-2">
                  <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--emerald)]" />
                  <span>
                    <b className="text-[var(--ink)]">Auto ID:</b> System assigns the next sequential <span className="font-mono-num">EMP</span> code on save.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin size={15} className="mt-0.5 shrink-0 text-[var(--brand-btn)]" />
                  <span>
                    <b className="text-[var(--ink)]">Org default location:</b> {s.default_location} (available: {s.locations.join(', ')}).
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Link2 size={15} className="mt-0.5 shrink-0 text-[var(--orange-fg,var(--warn-fg))]" />
                  <span>
                    <b className="text-[var(--ink)]">Next step:</b> After saving, assign projects on their profile or in Assignments.
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </Page>
    )
  }

  const projects = assignedProjects(e.id)
  const allEntries = entriesOf(e.id)
  const monthHours = sumH(entriesOf(e.id, today().slice(0, 8) + '01'))
  const year = today().slice(0, 4)
  const leaveTaken = store
    .all('leaves')
    .filter((l) => l.employee_id === e.id && l.status === 'Approved' && l.start_date.startsWith(year))
    .reduce((a, l) => a + leaveDays(l), 0)
  const activity = [
    ...store
      .all('audit')
      .filter((a) => a.actor_id === e.id || (a.entity === 'employee' && a.entity_id === e.id))
      .map((a) => ({
        at: a.at,
        text: `${a.action[0].toUpperCase()}${a.action.slice(1)} ${a.entity}${a.details.project ? ` — ${a.details.project}` : ''}`,
      })),
    ...allEntries.slice(-200).map((x) => ({ at: x.created_at, text: `Logged ${fmtH(x.hours)} on ${x.date}` })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6)
  const awards = store.all('applause').filter((a) => a.employee_id === e.id)
  const me = currentUser()

  return (
    <Page title="Employee Details" subtitle={`${e.name} · ${e.code}`} back="/admin/employees">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 4 cols: Identity + Overview + Projects */}
        <div className="space-y-4 lg:col-span-4">
          <Card className="text-center">
            <Avatar name={e.name} size={80} className="mx-auto" />
            <div className="mt-2.5">
              <Pill>{e.status === 'active' ? 'Active' : 'Offboarded'}</Pill>
            </div>
            <div className="mt-2 text-lg font-semibold text-[var(--ink)]">{e.name}</div>
            <div className="font-mono-num text-sm text-[var(--muted)]">{e.code}</div>
            {e.offboarded_at && (
              <div className="mt-1 text-xs text-[var(--muted)]">Offboarded {fmtDate(e.offboarded_at.slice(0, 10), true)}</div>
            )}
            <div className="mt-4 grid gap-2">
              <Button type="button" size="sm" variant="secondary" icon={<Clock size={14} />} onClick={() => nav(`/admin/hours?emp=${e.id}`)}>
                View Entries
              </Button>
              <Button type="button" size="sm" variant="secondary" icon={<BarChart3 size={14} />} onClick={() => nav(`/admin/analytics?emp=${e.id}`)}>
                View Analytics
              </Button>
              <Button type="button" size="sm" variant="secondary" icon={<CalendarDays size={14} />} onClick={() => nav(`/admin/calendar/${e.id}`)}>
                View Calendar
              </Button>
              {e.status === 'active' && e.id !== me?.id && (
                <Button type="button" size="sm" variant="danger" icon={<UserMinus size={14} />} onClick={() => setOff(true)}>
                  Offboard Employee
                </Button>
              )}
            </div>
          </Card>

          <Card title="Overview">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-2.5">
                <div className="text-xs text-[var(--muted)]">Projects</div>
                <div className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--ink)]">{projects.length}</div>
              </div>
              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-2.5">
                <div className="text-xs text-[var(--muted)]">Hours (mo)</div>
                <div className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--ink)]">{fmtH(monthHours)}</div>
              </div>
              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-2.5">
                <div className="text-xs text-[var(--muted)]">Leave ({year})</div>
                <div className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--ink)]">{leaveTaken}d</div>
              </div>
            </div>
          </Card>

          <Card
            title="Project Assignments"
            action={
              e.status === 'active' && (
                <Button type="button" size="sm" variant="outline" icon={<Link2 size={14} />} onClick={() => nav(`/admin/assignments?emp=${e.id}`)}>
                  Assign
                </Button>
              )
            }
          >
            {projects.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No assignments — the employee sees “Allocations Pending”.</p>
            ) : (
              projects.map((p) => (
                <div key={p.id} className="flex items-center justify-between border-b border-[var(--border-soft)] py-2.5 text-sm last:border-0">
                  <span className="min-w-0 truncate">
                    <span className="font-mono-num mr-2 rounded-[6px] bg-[var(--tile)] px-1.5 py-0.5 text-xs font-semibold text-[var(--muted)]">
                      {p.code}
                    </span>
                    <span className="text-[var(--ink)]">{p.name}</span>
                  </span>
                  <b className="font-mono-num shrink-0 text-[var(--ink)]">{fmtH(sumH(allEntries.filter((x) => x.project_id === p.id)))}</b>
                </div>
              ))
            )}
          </Card>
        </div>

        {/* Right 8 cols: Form + Recognition & Activity */}
        <div className="space-y-4 lg:col-span-8">
          {e.status === 'offboarded' && (
            <Info>Offboarded profiles are read-only. Historical data stays available for reporting and audit.</Info>
          )}
          {form}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card title="Recognition Received">
              {awards.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">None yet.</p>
              ) : (
                awards.map((a) => (
                  <div key={a.id} className="flex items-center gap-2.5 border-b border-[var(--border-soft)] py-2.5 text-sm last:border-0">
                    <Trophy size={15} className="shrink-0 text-[var(--orange-fg,var(--warn-fg))]" />
                    <span className="min-w-0 flex-1 text-[var(--ink)]">
                      {a.badge ? `${a.badge} — ` : ''}
                      {a.message}
                    </span>
                    <span className="shrink-0 text-xs text-[var(--muted)]">{fmtDate(a.created_at.slice(0, 10))}</span>
                  </div>
                ))
              )}
            </Card>

            <Card title="Recent Activity">
              {activity.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No activity yet.</p>
              ) : (
                activity.map((a, i) => (
                  <div key={i} className="flex items-start gap-3 border-b border-[var(--border-soft)] py-2 text-sm last:border-0">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--brand-btn)]" />
                    <span className="min-w-0 flex-1 text-[var(--ink)]">
                      {a.text}
                      <span className="block text-xs text-[var(--muted)]">{timeAgo(a.at)}</span>
                    </span>
                  </div>
                ))
              )}
            </Card>
          </div>
        </div>
      </div>

      <Confirm
        open={off}
        title="Offboard employee?"
        danger
        confirmLabel="Offboard"
        onClose={() => setOff(false)}
        text="Login access is revoked immediately and project assignments are removed. Historical entries remain intact. Re-activation isn't supported — a returning employee gets a new record."
        onConfirm={() => {
          run(() => offboardEmployee(e.id), 'Employee offboarded')
          setOff(false)
        }}
      />
    </Page>
  )
}
