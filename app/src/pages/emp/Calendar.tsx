import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock,
  Copy, ExternalLink, FileEdit, Lock, PackageCheck, Pencil, Plane, Plus, Unlock,
} from 'lucide-react'
import { Button, Card, Empty, Pill, cx, useStore } from '../../ui/kit'
import { MonthCalendar, type CalendarFilter } from '../../ui/MonthCalendar'
import { currentUser } from '../../lib/actions'
import { addDays, fmtDate, fmtLongDay, monthEnd, monthStart, range, today } from '../../lib/dates'
import {
  approvedLeaveOn, checkInOn, dayStatus, entriesOf, entriesOn, fmtH,
  isDateLocked, projectLabel, settings, sumH,
} from '../../lib/logic'

const FILTERS: { value: CalendarFilter; label: string }[] = [
  { value: 'all', label: 'All Days' },
  { value: 'logged', label: 'Logged' },
  { value: 'missing', label: 'Missing' },
  { value: 'leave', label: 'Leave' },
]

export default function CalendarView() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const [filter, setFilter] = useState<CalendarFilter>('all')

  const t = today()
  const month = monthStart(sp.get('m') ?? t)
  const mEnd = monthEnd(month)
  const rawD = sp.get('d')
  const defaultDay = t.slice(0, 7) === month.slice(0, 7) ? t : (u.join_date > month && u.join_date <= mEnd ? u.join_date : month)
  const selectedDate = rawD && rawD.slice(0, 7) === month.slice(0, 7) ? rawD : defaultDay

  const handleDay = (d: string) => {
    if (d < u.join_date) return
    setSp({ m: monthStart(d), d })
  }

  const handleMonth = (m: string) => {
    const targetD = m === monthStart(t) ? t : (u.join_date > m && u.join_date <= monthEnd(m) ? u.join_date : m)
    setSp({ m, d: targetD })
  }

  const daysInMonth = range(month, mEnd).filter((d) => d >= u.join_date)
  const monthEntries = entriesOf(u.id, month, mEnd)
  const totalMonthHours = sumH(monthEntries)
  const loggedDaysCount = daysInMonth.filter((d) => dayStatus(u, d, t) === 'logged').length
  const missingDaysCount = daysInMonth.filter((d) => dayStatus(u, d, t) === 'missing').length
  const leaveDaysCount = daysInMonth.filter((d) => dayStatus(u, d, t) === 'leave').length

  const selEntries = entriesOn(u.id, selectedDate).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const selTotal = sumH(selEntries)
  const selLeave = approvedLeaveOn(u.id, selectedDate)
  const selStatus = dayStatus(u, selectedDate, t)
  const selLocked = isDateLocked(selectedDate)
  const selFuture = selectedDate > t
  const selBeforeJoin = selectedDate < u.join_date
  const selCheckIn = checkInOn(u.id, selectedDate)
  const selCorrections = store
    .all('corrections')
    .filter((c) => c.employee_id === u.id && c.date === selectedDate)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const canApplyLeave = !selBeforeJoin && selectedDate >= addDays(t, -settings().retro_leave_days)

  const filterCount = (f: CalendarFilter) =>
    f === 'logged' ? loggedDaysCount : f === 'missing' ? missingDaysCount : f === 'leave' ? leaveDaysCount : daysInMonth.length

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 pb-24 pt-4 anim-in sm:px-6 md:px-8 md:pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--medium-bg)] text-[var(--medium-fg)]">
            <CalendarDays size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold tracking-tight text-[var(--ink)] sm:text-[26px]">Work Calendar</h1>
            <p className="mt-0.5 text-sm text-[var(--muted)]">Filter your month, inspect any day, and log or correct hours</p>
          </div>
        </div>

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
            variant="warning"
            icon={<FileEdit size={14} />}
            onClick={() => nav(`/correction?kind=${selEntries.length ? 'edit' : 'add'}&date=${selectedDate}`)}
          >
            Request Correction
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<Plus size={14} />}
            onClick={() => nav(selLocked || selBeforeJoin ? '/add' : `/add?date=${selectedDate}`)}
          >
            Add Work
          </Button>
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

          {/* Filter Chips */}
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

      {/* 12-Column Website Calendar + Live Day Inspector */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <MonthCalendar
            emp={u}
            month={month}
            selectedDate={selectedDate}
            filter={filter}
            onMonth={handleMonth}
            onDay={handleDay}
          />
        </div>

        <div className="min-w-0 lg:col-span-4 lg:sticky lg:top-20">
          <Card className="space-y-4">
            {/* Inspector Header */}
            <div className="space-y-2 border-b border-[var(--border-soft)] pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-2)]">Selected Day</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={selectedDate <= u.join_date}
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

            {/* Hours Logged Banner */}
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/60 p-3.5">
              <div>
                <div className="text-xs font-medium text-[var(--muted)]">Total Hours Logged</div>
                <div className="font-mono-num text-2xl font-bold leading-tight text-[var(--ink)]">{fmtH(selTotal)}</div>
              </div>
              <div className="text-right">
                <div className="font-mono-num text-xs font-semibold text-[var(--ink)]">
                  {selEntries.length} {selEntries.length === 1 ? 'entry' : 'entries'}
                </div>
                {selCheckIn ? (
                  <div className="mt-0.5 text-xs text-[var(--muted)]">Mode: {selCheckIn.mode}</div>
                ) : (
                  <div className="mt-0.5 text-xs text-[var(--muted-2)]">
                    {selectedDate === t ? 'Today' : fmtDate(selectedDate)}
                  </div>
                )}
              </div>
            </div>

            {/* Leave Notice */}
            {selLeave && (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--orange-border)] bg-[var(--orange-bg)] p-3 text-xs text-[var(--orange-fg)]">
                <Plane size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-semibold">
                    Approved {selLeave.type === 'Half Day' ? `Half-Day (${selLeave.session})` : selLeave.type} Leave · {selLeave.reason}
                  </div>
                  {selLeave.notes && <p className="opacity-90 break-words">{selLeave.notes}</p>}
                </div>
              </div>
            )}

            {/* Missing Warning */}
            {selStatus === 'missing' && (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--low-border)] bg-[var(--low-bg)] p-3 text-xs text-[var(--low-fg)]">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">Missing workday log</div>
                  <p className="mt-0.5 opacity-90">
                    {selLocked
                      ? 'This week is locked. Submit a correction request to log hours.'
                      : 'No work or leave recorded yet. Log work or apply leave below.'}
                  </p>
                </div>
              </div>
            )}

            {/* Entries List */}
            {selEntries.length > 0 ? (
              <div className="scroll-thin max-h-[380px] space-y-2.5 overflow-y-auto pr-0.5">
                {selEntries.map((e) => (
                  <div
                    key={e.id}
                    className="space-y-2 rounded-[12px] border border-[var(--border-soft)] bg-[var(--card)] p-3 transition hover:border-[var(--border-hover)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[var(--ink)] break-words">{projectLabel(e)}</div>
                        <div className="mt-0.5 text-xs text-[var(--muted)]">
                          {e.stage ?? 'Internal work'} · {e.location}
                          {e.stage_completed && (
                            <span className="ml-1.5 font-semibold text-[var(--high-fg)]">✓ Stage completed</span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono-num shrink-0 rounded-[8px] border border-[var(--high-fg)]/25 bg-[var(--high-bg)] px-2 py-0.5 text-xs font-bold text-[var(--high-fg)]">
                        {fmtH(e.hours)}
                      </span>
                    </div>

                    {e.description && <p className="text-xs text-[var(--muted)] break-words">{e.description}</p>}

                    {e.deliverable && (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--high-fg)] break-words">
                        <PackageCheck size={13} className="shrink-0" aria-hidden="true" />
                        <span>{e.deliverable}</span>
                      </div>
                    )}

                    {e.deliverable_url && (
                      <a
                        href={e.deliverable_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--medium-fg)] hover:underline"
                      >
                        Deliverable proof <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    )}

                    {e.updated_by_role === 'admin' && (
                      <div className="text-xs text-[var(--orange-fg)]">Modified by Admin — {e.updated_by_name}</div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {!selLocked ? (
                        <Button size="sm" variant="outline" icon={<Pencil size={12} />} onClick={() => nav(`/add?edit=${e.id}`)}>
                          Edit
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="warning"
                          icon={<FileEdit size={12} />}
                          onClick={() => nav(`/correction?kind=edit&entry=${e.id}&date=${selectedDate}`)}
                        >
                          Request Edit
                        </Button>
                      )}
                      <Button size="sm" variant="warning" icon={<Copy size={12} />} onClick={() => nav(`/add?copy=${e.id}`)}>
                        Copy
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : !selLeave && selStatus !== 'missing' && (
              <Empty
                title="No work logged"
                text={selFuture ? 'Upcoming date — select an earlier date or plan ahead.' : 'No entries logged for this date.'}
              />
            )}

            {/* Corrections for Selected Date */}
            {selCorrections.length > 0 && (
              <div className="space-y-1.5 rounded-[12px] border border-[var(--orange-border)] bg-[var(--orange-bg)]/50 p-3">
                <div className="text-xs font-semibold text-[var(--orange-fg)]">Correction Requests</div>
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

            {/* Multi-Color Action Footer */}
            {!selBeforeJoin && (
              <div className="space-y-2 border-t border-[var(--border-soft)] pt-3">
                {!selLocked ? (
                  <>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                      <Button variant="primary" block icon={<Plus size={15} />} onClick={() => nav(`/add?date=${selectedDate}`)}>
                        Log Work
                      </Button>
                      <Button variant="outline" block icon={<ExternalLink size={14} />} onClick={() => nav(`/day/${selectedDate}`)}>
                        Full Day
                      </Button>
                    </div>
                    {selEntries.length > 0 && (
                      <Button variant="warning" block icon={<Copy size={14} />} onClick={() => nav(`/add?copyDay=${selectedDate}`)}>
                        Copy Day to Another Date
                      </Button>
                    )}
                    {canApplyLeave && !selLeave && (
                      <Button variant="success" block icon={<Plane size={15} />} onClick={() => nav('/leave/apply')}>
                        Apply Leave
                      </Button>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">
                    <Button
                      variant="warning"
                      block
                      icon={<FileEdit size={15} />}
                      onClick={() => nav(`/correction?kind=${selEntries.length ? 'edit' : 'add'}&date=${selectedDate}`)}
                    >
                      Request Correction
                    </Button>
                    <Button variant="outline" block icon={<ExternalLink size={14} />} onClick={() => nav(`/day/${selectedDate}`)}>
                      Open Full Day View
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
