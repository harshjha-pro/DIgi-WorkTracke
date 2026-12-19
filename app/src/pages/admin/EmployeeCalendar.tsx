import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertCircle, AlertTriangle, ArrowLeft, Bell, CalendarDays, CheckCircle2, ChevronLeft,
  ChevronRight, Clock, ExternalLink, FileEdit, Lock, PackageCheck, Pencil, Plane, Unlock, User,
} from 'lucide-react'
import { Avatar, Button, Card, Empty, Page, Pill, Select, cx, run, useStore } from '../../ui/kit'
import { MonthCalendar, type CalendarFilter } from '../../ui/MonthCalendar'
import { EditEntryModal } from './Hours'
import { nudgeEmployee } from '../../lib/actions'
import { addDays, fmtDate, fmtLongDay, monthEnd, monthStart, range, today } from '../../lib/dates'
import {
  approvedLeaveOn, checkInOn, dayStatus, entriesOf, entriesOn, fmtH,
  isDateLocked, projectLabel, sumH,
} from '../../lib/logic'
import type { WorkEntry } from '../../lib/types'

const FILTERS: { value: CalendarFilter; label: string }[] = [
  { value: 'all', label: 'All Days' },
  { value: 'logged', label: 'Logged' },
  { value: 'missing', label: 'Missing' },
  { value: 'leave', label: 'Leave' },
]

export default function EmployeeCalendar() {
  const store = useStore()
  const { id } = useParams()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const [filter, setFilter] = useState<CalendarFilter>('all')
  const [edit, setEdit] = useState<WorkEntry | null>(null)

  const e = store.get('employees', id)
  if (!e) return <Page title="Calendar" back><Empty title="Employee not found" /></Page>

  const t = today()
  const month = monthStart(sp.get('m') ?? t)
  const mEnd = monthEnd(month)
  const rawD = sp.get('d')
  const defaultDay = t.slice(0, 7) === month.slice(0, 7) ? t : (e.join_date > month && e.join_date <= mEnd ? e.join_date : month)
  const selectedDate = rawD && rawD.slice(0, 7) === month.slice(0, 7) ? rawD : defaultDay

  const handleDay = (d: string) => {
    if (d < e.join_date) return
    setSp({ m: monthStart(d), d })
  }

  const handleMonth = (m: string) => {
    const targetD = m === monthStart(t) ? t : (e.join_date > m && e.join_date <= monthEnd(m) ? e.join_date : m)
    setSp({ m, d: targetD })
  }

  const employees = store
    .all('employees')
    .filter((x) => x.role === 'employee')
    .sort((a, b) => a.name.localeCompare(b.name))

  const daysInMonth = range(month, mEnd).filter((d) => d >= e.join_date)
  const monthEntries = entriesOf(e.id, month, mEnd)
  const totalMonthHours = sumH(monthEntries)
  const loggedDaysCount = daysInMonth.filter((d) => dayStatus(e, d, t) === 'logged').length
  const missingDaysCount = daysInMonth.filter((d) => dayStatus(e, d, t) === 'missing').length
  const leaveDaysCount = daysInMonth.filter((d) => dayStatus(e, d, t) === 'leave').length

  const es = entriesOn(e.id, selectedDate).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const dayTotal = sumH(es)
  const leave = approvedLeaveOn(e.id, selectedDate)
  const selStatus = dayStatus(e, selectedDate, t)
  const selLocked = isDateLocked(selectedDate)
  const selFuture = selectedDate > t
  const selBeforeJoin = selectedDate < e.join_date
  const selCheckIn = checkInOn(e.id, selectedDate)
  const selCorrections = store
    .all('corrections')
    .filter((c) => c.employee_id === e.id && c.date === selectedDate)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  const filterCount = (f: CalendarFilter) =>
    f === 'logged' ? loggedDaysCount : f === 'missing' ? missingDaysCount : f === 'leave' ? leaveDaysCount : daysInMonth.length

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 pb-24 pt-5 anim-in sm:px-6 md:px-8 md:pb-10 md:pt-7">
      {/* Top Navigation & Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => nav(-1)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] px-3 py-1.5 text-[13px] font-medium text-[var(--muted)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)] hover:text-[var(--ink)]"
          >
            <ArrowLeft size={15} /> Back
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<CalendarDays size={14} />}
              onClick={() => {
                setFilter('all')
                setSp({ m: monthStart(t), d: t })
              }}
            >
              Today
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<User size={14} />}
              onClick={() => nav(`/admin/employees/${e.id}`)}
            >
              Profile
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon={<Clock size={14} />}
              onClick={() => nav(`/admin/hours?emp=${e.id}&from=${month}&to=${mEnd}`)}
            >
              All Hours
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={e.name} size={42} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-[22px] font-semibold tracking-tight text-[var(--ink)] sm:text-[26px]">
                  {e.name} — Calendar
                </h1>
                {e.status !== 'active' && <Pill>Offboarded</Pill>}
              </div>
              <p className="mt-0.5 text-sm text-[var(--muted)]">
                {e.code} · {e.default_location} · Joined {fmtDate(e.join_date, true)}
              </p>
            </div>
          </div>

          <div className="w-full md:w-64">
            <Select
              aria-label="Switch employee calendar"
              value={e.id}
              onChange={(x) => nav(`/admin/calendar/${x.target.value}?m=${month}&d=${selectedDate}`, { replace: true })}
            >
              {employees.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} ({x.code}){x.status !== 'active' ? ' · Offboarded' : ''}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* Top Filter & Summary Toolbar */}
      <Card pad={false} className="p-3.5 sm:px-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Month KPI Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] px-3 py-1.5 text-xs font-medium text-[var(--ink)]">
              <Clock size={14} className="text-[var(--brand-btn)]" aria-hidden="true" />
              <span className="font-mono-num text-sm font-bold">{fmtH(totalMonthHours)}</span>
              <span className="text-[var(--muted)]">month hours</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--high-fg)]/25 bg-[var(--high-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--high-fg)]">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span className="font-mono-num">{loggedDaysCount}</span>
              <span>Logged</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--low-border)] bg-[var(--low-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--low-fg)]">
              <AlertTriangle size={14} aria-hidden="true" />
              <span className="font-mono-num">{missingDaysCount}</span>
              <span>Missing</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--orange-border)] bg-[var(--orange-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--orange-fg)]">
              <Plane size={14} aria-hidden="true" />
              <span className="font-mono-num">{leaveDaysCount}</span>
              <span>Leave</span>
            </span>
          </div>

          {/* Status Filter Chips */}
          <div role="group" aria-label="Filter calendar by day status" className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((opt) => {
              const active = filter === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(opt.value)}
                  className={cx(
                    'inline-flex h-8 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-medium transition cursor-pointer',
                    active && opt.value === 'all' && 'border-[var(--brand-btn)] bg-[var(--brand-btn)] font-semibold text-white',
                    active && opt.value === 'logged' && 'border-[var(--high-fg)]/45 bg-[var(--high-bg)] font-semibold text-[var(--high-fg)]',
                    active && opt.value === 'missing' && 'border-[var(--low-border)] bg-[var(--low-bg)] font-semibold text-[var(--low-fg)]',
                    active && opt.value === 'leave' && 'border-[var(--orange-border)] bg-[var(--orange-bg)] font-semibold text-[var(--orange-fg)]',
                    !active && 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--muted)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)] hover:text-[var(--ink)]',
                  )}
                >
                  <span>{opt.label}</span>
                  <span className={cx('font-mono-num text-xs', active ? 'opacity-90' : 'text-[var(--muted-2)]')}>
                    {filterCount(opt.value)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </Card>

      {/* 12-Column Website Layout */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left 8 cols: Full-width Month Calendar */}
        <div className="min-w-0 lg:col-span-8">
          <MonthCalendar
            emp={e}
            month={month}
            selectedDate={selectedDate}
            filter={filter}
            onMonth={handleMonth}
            onDay={handleDay}
          />
        </div>

        {/* Right 4 cols: Live Admin Day Inspector */}
        <div className="min-w-0 lg:col-span-4 lg:sticky lg:top-20">
          <Card className="space-y-4">
            {/* Inspector Header */}
            <div className="space-y-2 border-b border-[var(--border-soft)] pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-2)]">Admin Day Inspector</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={selectedDate <= e.join_date}
                    onClick={() => handleDay(addDays(selectedDate, -1))}
                    aria-label="Previous day"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDay(addDays(selectedDate, 1))}
                    aria-label="Next day"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--ink)]">{fmtLongDay(selectedDate)}</h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selFuture ? (
                    <Pill>Upcoming</Pill>
                  ) : selBeforeJoin ? (
                    <Pill>Pre-join</Pill>
                  ) : selLocked ? (
                    <Pill tone="Locked"><Lock size={12} /> Locked</Pill>
                  ) : (
                    <span className="inline-flex h-7 items-center gap-1 rounded-[10px] border border-[var(--high-fg)]/25 bg-[var(--high-bg)] px-2.5 text-xs font-semibold text-[var(--high-fg)]">
                      <Unlock size={12} /> Open
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Day Summary */}
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/60 p-3.5">
              <div>
                <div className="text-xs font-medium text-[var(--muted)]">Logged by {e.name.split(' ')[0]}</div>
                <div className="font-mono-num text-2xl font-bold leading-tight text-[var(--ink)]">{fmtH(dayTotal)}</div>
              </div>
              <div className="text-right">
                <div className="font-mono-num text-xs font-semibold text-[var(--ink)]">
                  {es.length} {es.length === 1 ? 'entry' : 'entries'}
                </div>
                <div className="mt-0.5 text-xs text-[var(--muted-2)]">
                  {selCheckIn ? `Check-in: ${selCheckIn.mode}` : selectedDate === t ? 'Today' : fmtDate(selectedDate)}
                </div>
              </div>
            </div>

            {/* Morning Check-In Context (if present) */}
            {selCheckIn && (
              <div className="space-y-1 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/35 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ink)]">Daily Check-In · {selCheckIn.mode}</span>
                  {selCheckIn.stage && <Pill tone="Open">{selCheckIn.stage}</Pill>}
                </div>
                <p className="text-[var(--muted)] break-words">{selCheckIn.focus}</p>
                {selCheckIn.blocker && (
                  <div className="mt-1 inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--low-border)] bg-[var(--low-bg)] px-2 py-1 text-xs font-medium text-[var(--low-fg)]">
                    <AlertCircle size={12} aria-hidden="true" /> Blocker: {selCheckIn.blocker}
                  </div>
                )}
              </div>
            )}

            {/* Leave Info */}
            {leave && (
              <div className="space-y-2 rounded-[12px] border border-[var(--orange-border)] bg-[var(--orange-bg)] p-3 text-xs text-[var(--orange-fg)]">
                <div className="flex items-start gap-2">
                  <Plane size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-semibold">
                      Approved {leave.type === 'Half Day' ? `Half-Day (${leave.session})` : leave.type} Leave · {leave.reason}
                    </div>
                    {leave.notes && <p className="opacity-90 break-words">{leave.notes}</p>}
                    {leave.admin_comment && <p className="opacity-85 break-words">Admin note: {leave.admin_comment}</p>}
                  </div>
                </div>
                <Button size="sm" variant="warning" block onClick={() => nav('/admin/leave')}>
                  Open Leave Queue
                </Button>
              </div>
            )}

            {/* Missing Day Warning & Action */}
            {selStatus === 'missing' && (
              <div className="space-y-2.5 rounded-[12px] border border-[var(--low-border)] bg-[var(--low-bg)] p-3 text-xs text-[var(--low-fg)]">
                <div className="flex items-start gap-2">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">Missing workday log</div>
                    <p className="mt-0.5 opacity-90">
                      No work entries or approved leave recorded for {fmtDate(selectedDate, true)}.
                    </p>
                  </div>
                </div>
                {e.status === 'active' && (
                  <Button
                    size="sm"
                    variant="warning"
                    block
                    icon={<Bell size={14} />}
                    onClick={() =>
                      run(
                        () => nudgeEmployee(e.id, `Please log your work or submit leave for ${fmtDate(selectedDate, true)}.`),
                        `Reminder sent to ${e.name}`,
                      )
                    }
                  >
                    Send Log Reminder
                  </Button>
                )}
              </div>
            )}

            {/* Entries List (Click Edit to open EditEntryModal) */}
            {es.length > 0 ? (
              <div className="scroll-thin max-h-[380px] space-y-2.5 overflow-y-auto pr-0.5">
                {es.map((x) => (
                  <div
                    key={x.id}
                    className="space-y-2 rounded-[12px] border border-[var(--border-soft)] bg-[var(--card)] p-3 transition hover:border-[var(--border-hover)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[var(--ink)] break-words">{projectLabel(x)}</div>
                        <div className="mt-0.5 text-xs text-[var(--muted)]">
                          {x.stage ?? 'Internal'} · {x.location}
                          {x.stage_completed && (
                            <span className="ml-1.5 font-semibold text-[var(--high-fg)]">✓ Stage completed</span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono-num shrink-0 rounded-[8px] border border-[var(--high-fg)]/25 bg-[var(--high-bg)] px-2 py-0.5 text-xs font-bold text-[var(--high-fg)]">
                        {fmtH(x.hours)}
                      </span>
                    </div>

                    {x.description && <p className="text-xs text-[var(--muted)] break-words">{x.description}</p>}

                    {x.deliverable && (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--high-fg)] break-words">
                        <PackageCheck size={13} className="shrink-0" aria-hidden="true" />
                        <span>{x.deliverable}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        {x.deliverable_url && (
                          <a
                            href={x.deliverable_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--medium-fg)] hover:underline"
                          >
                            Proof link <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                        {x.updated_by_role === 'admin' && (
                          <div className="text-xs text-[var(--orange-fg)]">Modified by Admin — {x.updated_by_name}</div>
                        )}
                      </div>

                      <Button
                        size="sm"
                        variant="warning"
                        icon={<Pencil size={12} />}
                        onClick={() => setEdit(x)}
                      >
                        Edit Entry
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : !leave && selStatus !== 'missing' && (
              <Empty
                title="No work logged"
                text={selFuture ? 'Upcoming date.' : 'No entries recorded for this date.'}
              />
            )}

            {/* Corrections for Selected Date */}
            {selCorrections.length > 0 && (
              <div className="space-y-2 rounded-[12px] border border-[var(--orange-border)] bg-[var(--orange-bg)]/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--orange-fg)]">Correction Requests</span>
                  <Button size="sm" variant="warning" icon={<FileEdit size={12} />} onClick={() => nav('/admin/corrections')}>
                    Review
                  </Button>
                </div>
                {selCorrections.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium capitalize text-[var(--ink)]">
                      {c.kind === 'add' ? 'Add entry' : c.kind === 'delete' ? 'Remove entry' : 'Edit entry'} — {c.reason}
                    </span>
                    <Pill>{c.status}</Pill>
                  </div>
                ))}
              </div>
            )}

            {/* Footer Links */}
            <div className="grid grid-cols-1 gap-2 border-t border-[var(--border-soft)] pt-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Button
                variant="outline"
                block
                icon={<Clock size={14} />}
                onClick={() => nav(`/admin/hours?emp=${e.id}&from=${selectedDate}&to=${selectedDate}`)}
              >
                Day in Hours
              </Button>
              <Button
                variant="outline"
                block
                icon={<User size={14} />}
                onClick={() => nav(`/admin/employees/${e.id}`)}
              >
                Employee Profile
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {edit && <EditEntryModal entry={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}
