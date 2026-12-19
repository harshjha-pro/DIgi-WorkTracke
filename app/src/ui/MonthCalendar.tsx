import { AlertCircle, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Lock, Plane } from 'lucide-react'
import { addDays, addMonths, DOW_SHORT, fmtLongDay, fmtMonth, monthEnd, monthStart, today, weekStart } from '../lib/dates'
import { dayStatus, entriesOn, fmtH, isDateLocked, sumH } from '../lib/logic'
import type { Employee } from '../lib/types'
import { Card, cx, useStore } from './kit'

export type CalendarFilter = 'all' | 'logged' | 'missing' | 'leave'

export function MonthCalendar({
  emp,
  month,
  onMonth,
  onDay,
  selectedDate,
  filter = 'all',
}: {
  emp: Employee
  month: string
  onMonth: (m: string) => void
  onDay: (d: string) => void
  selectedDate?: string
  filter?: CalendarFilter
}) {
  useStore()
  const t = today()
  const start = weekStart(month)
  const end = monthEnd(month)
  const mPrefix = month.slice(0, 7)
  const cells: string[] = []
  for (let d = start; d <= end || cells.length % 7; d = addDays(d, 1)) cells.push(d)
  const canPrev = monthStart(emp.join_date) < month
  const isCurrentMonth = month === monthStart(t)

  let loggedCount = 0
  let missingCount = 0
  let leaveCount = 0
  let lockedCount = 0
  for (const d of cells) {
    if (d.slice(0, 7) !== mPrefix || d < emp.join_date) continue
    const st = dayStatus(emp, d, t)
    if (st === 'logged') loggedCount += 1
    else if (st === 'missing') missingCount += 1
    else if (st === 'leave') leaveCount += 1
    if (d <= t && isDateLocked(d)) lockedCount += 1
  }

  return (
    <Card pad={false} className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => onMonth(addMonths(month, -1))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)] disabled:cursor-not-allowed disabled:opacity-35"
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-2 px-1">
            <CalendarIcon size={16} className="hidden text-[var(--brand-btn)] sm:block" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold tracking-tight text-[var(--ink)] sm:text-base">{fmtMonth(month)}</h2>
          </div>
          <button
            type="button"
            onClick={() => onMonth(addMonths(month, 1))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={() => onMonth(monthStart(t))}
              className="inline-flex h-8 items-center rounded-[8px] border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--card)]"
            >
              This Month
            </button>
          )}
          {filter !== 'all' && (
            <span className="rounded-[8px] border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 py-1 text-xs font-medium capitalize text-[var(--muted)]">
              Filter: <b className="text-[var(--ink)]">{filter}</b>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 px-2 pt-3 pb-1 text-center text-xs font-semibold uppercase tracking-wider text-[var(--muted-2)] sm:gap-1.5 sm:px-3">
        {DOW_SHORT.map((d, idx) => (
          <div key={d} className={cx('py-1', idx >= 5 && 'text-[var(--muted-2)]/75')}>
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 p-2 sm:gap-1.5 sm:p-3">
        {cells.map((d) => {
          const out = d.slice(0, 7) !== mPrefix
          const st = dayStatus(emp, d, t)
          const locked = d <= t && d >= emp.join_date && isDateLocked(d)
          const es = entriesOn(emp.id, d)
          const h = sumH(es)
          const count = es.length
          const isSelected = selectedDate === d
          const isToday = d === t
          const isDisabled = d < emp.join_date
          const matchesFilter = filter === 'all' || st === filter
          const dimmed = !matchesFilter

          const statusDesc = st === 'logged'
            ? `${fmtH(h)} logged (${count} ${count === 1 ? 'entry' : 'entries'})`
            : st === 'missing'
              ? 'missing work entry'
              : st === 'leave'
                ? 'approved leave'
                : st === 'future'
                  ? 'upcoming day'
                  : 'no entries'

          return (
            <button
              type="button"
              key={d}
              onClick={() => onDay(d)}
              disabled={isDisabled}
              aria-pressed={isSelected}
              aria-label={`${fmtLongDay(d)}, ${statusDesc}${locked ? ', locked' : ''}`}
              className={cx(
                'relative flex min-h-[58px] flex-col items-center justify-between rounded-[10px] border px-0.5 py-1.5 text-center transition sm:min-h-[70px] sm:p-1.5 md:min-h-[82px] md:items-start md:rounded-[12px] md:p-2 md:text-left',
                'cursor-pointer disabled:cursor-not-allowed disabled:opacity-30',
                st === 'logged' && 'border-[var(--high-fg)]/25 bg-[var(--high-bg)] text-[var(--high-fg)] hover:border-[var(--high-fg)]/55',
                st === 'missing' && 'border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)] hover:border-[var(--low-fg)]/55',
                st === 'leave' && 'border-[var(--orange-border)] bg-[var(--orange-bg)] text-[var(--orange-fg)] hover:border-[var(--orange-fg)]/55',
                st === 'neutral' && 'border-[var(--border-soft)] bg-[var(--tile)]/55 text-[var(--muted)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                st === 'future' && 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]/70',
                dimmed && out && 'opacity-25',
                dimmed && !out && 'opacity-40',
                !dimmed && out && 'opacity-45',
                isSelected && 'z-10 ring-2 ring-[var(--brand-btn)] ring-offset-1 ring-offset-[var(--card)] shadow-xs',
                !isSelected && isToday && 'ring-2 ring-[var(--ink-soft)]/45',
              )}
            >
              <div className="flex w-full items-center justify-between gap-0.5">
                <span
                  className={cx(
                    'font-mono-num inline-flex h-5 min-w-5 items-center justify-center rounded-md text-xs font-semibold leading-none md:text-[13px]',
                    isToday && 'bg-[var(--brand-btn)] px-1 text-white',
                  )}
                >
                  {Number(d.slice(8))}
                </span>
                {locked && (
                  <Lock
                    size={12}
                    aria-hidden="true"
                    className="shrink-0 opacity-70"
                  />
                )}
              </div>

              {st === 'logged' && (
                <>
                  <span className="font-mono-num text-xs font-bold leading-none md:hidden">{fmtH(h)}</span>
                  <div className="hidden w-full items-center justify-between gap-1 md:flex">
                    <span className="font-mono-num text-xs font-bold leading-none">{fmtH(h)}</span>
                    <span className="font-mono-num inline-flex items-center rounded-full border border-[var(--high-fg)]/25 bg-[var(--card)]/85 px-1.5 py-0.5 text-xs font-semibold leading-none text-[var(--high-fg)]">
                      {count}
                    </span>
                  </div>
                </>
              )}

              {st === 'missing' && (
                <>
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--low-fg)]/15 px-1 text-xs font-bold leading-none text-[var(--low-fg)] md:hidden">
                    !
                  </span>
                  <span className="hidden items-center gap-1 rounded-md border border-[var(--low-border)] bg-[var(--card)]/85 px-1.5 py-0.5 text-xs font-semibold leading-none text-[var(--low-fg)] md:inline-flex">
                    <AlertCircle size={11} aria-hidden="true" className="shrink-0" />
                    Missing
                  </span>
                </>
              )}

              {st === 'leave' && (
                <>
                  <span className="max-w-full truncate text-xs font-semibold leading-none text-[var(--orange-fg)] md:hidden">
                    Leave
                  </span>
                  <div className="hidden w-full items-center justify-between gap-1 md:flex">
                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--orange-border)] bg-[var(--card)]/85 px-1.5 py-0.5 text-xs font-semibold leading-none text-[var(--orange-fg)]">
                      <Plane size={10} aria-hidden="true" className="shrink-0" />
                      Leave
                    </span>
                    {h > 0 && <span className="font-mono-num text-xs font-semibold leading-none">{fmtH(h)}</span>}
                  </div>
                </>
              )}

              {(st === 'future' || st === 'neutral') && isToday && (
                <span className="hidden text-xs font-semibold leading-none text-[var(--brand-btn)] md:inline">Today</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] bg-[var(--tile)]/35 px-4 py-3 text-xs text-[var(--muted)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded border border-[var(--high-fg)]/35 bg-[var(--high-bg)]" />
            <span>Logged</span>
            <span className="font-mono-num font-semibold text-[var(--high-fg)]">({loggedCount})</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded border border-[var(--low-border)] bg-[var(--low-bg)]" />
            <span>Missing</span>
            <span className="font-mono-num font-semibold text-[var(--low-fg)]">({missingCount})</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded border border-[var(--orange-border)] bg-[var(--orange-bg)]" />
            <span>Leave</span>
            <span className="font-mono-num font-semibold text-[var(--orange-fg)]">({leaveCount})</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Lock size={12} className="text-[var(--muted-2)]" aria-hidden="true" />
            <span>Locked</span>
            <span className="font-mono-num font-semibold text-[var(--ink)]">({lockedCount})</span>
          </span>
        </div>
        <span className="text-xs text-[var(--muted-2)]">Click any day to inspect</span>
      </div>
    </Card>
  )
}
