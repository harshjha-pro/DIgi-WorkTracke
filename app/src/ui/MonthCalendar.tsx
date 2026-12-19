import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { addDays, addMonths, DOW_SHORT, fmtMonth, monthEnd, monthStart, today, weekStart } from '../lib/dates'
import { dayStatus, entriesOn, fmtH, isDateLocked, sumH } from '../lib/logic'
import type { Employee } from '../lib/types'
import { Card, cx, useStore } from './kit'

export function MonthCalendar({ emp, month, onMonth, onDay }: { emp: Employee; month: string; onMonth: (m: string) => void; onDay: (d: string) => void }) {
  useStore()
  const t = today()
  const start = weekStart(month)
  const end = monthEnd(month)
  const cells: string[] = []
  for (let d = start; d <= end || cells.length % 7; d = addDays(d, 1)) cells.push(d)
  const canPrev = monthStart(emp.join_date) < month
  return (
    <Card pad={false}>
      <div className="flex items-center justify-between px-3 py-3">
        <button disabled={!canPrev} onClick={() => onMonth(addMonths(month, -1))} className="rounded-lg p-2 hover:bg-bg disabled:opacity-30" aria-label="Previous month"><ChevronLeft size={18} /></button>
        <b className="text-[15px]">{fmtMonth(month)}</b>
        <button onClick={() => onMonth(addMonths(month, 1))} className="rounded-lg p-2 hover:bg-bg" aria-label="Next month"><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 px-2 text-center text-xs font-semibold text-muted">{DOW_SHORT.map((d) => <div key={d} className="py-1">{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1 p-2">
        {cells.map((d) => {
          const out = d.slice(0, 7) !== month.slice(0, 7)
          const st = dayStatus(emp, d, t)
          const locked = d <= t && d >= emp.join_date && isDateLocked(d)
          const h = sumH(entriesOn(emp.id, d))
          return (
            <button key={d} onClick={() => onDay(d)} disabled={d < emp.join_date}
              className={cx('relative flex aspect-square flex-col items-center justify-center rounded-[12px] text-[14px] font-medium transition disabled:cursor-default disabled:opacity-35',
                out && 'opacity-40',
                st === 'logged' && 'bg-[var(--high-bg)] text-[var(--high-fg)]',
                st === 'missing' && 'bg-[var(--low-bg)] text-[var(--low-fg)]',
                st === 'leave' && 'bg-[var(--medium-bg)] text-[var(--medium-fg)]',
                d === t && 'ring-2 ring-[var(--ink-soft)]',
                st === 'future' || st === 'neutral' ? 'hover:bg-[var(--tile)]' : '')}>
              {Number(d.slice(8))}
              {st === 'logged' && <span className="text-xs font-medium leading-none">{fmtH(h)}</span>}
              {st === 'missing' && <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[var(--low-fg)]" />}
              {st === 'leave' && <span className="text-xs font-medium leading-none">Leave</span>}
              {locked && <Lock size={9} className="absolute right-1 top-1 text-[var(--muted-2)]" />}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[var(--border-soft)] px-4 py-3 text-[12px] text-[var(--muted)]">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[var(--high-bg)]" /> Logged</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[var(--low-bg)]" /> Partial / Missing</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[var(--medium-bg)]" /> Leave</span>
        <span className="flex items-center gap-1.5"><Lock size={12} className="text-[var(--muted-2)]" /> Locked</span>
      </div>
    </Card>
  )
}
