import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Copy, Lock, Info as InfoIcon, Check, Search, X } from 'lucide-react'
import { Button, Card, Field, Info, Modal, Select, Toggle, cx, run, toast, useStore } from '../../ui/kit'
import { currentUser, deleteOwnEntry, saveOwnEntry } from '../../lib/actions'
import { addDays, daysBetween, DOW_SHORT, fmtDate, fmtDay, today, weekDays, weekStart } from '../../lib/dates'
import { assignedProjects, entriesOf, fmtH, isWeekLocked, lockAt, settings, sumH, templateStages } from '../../lib/logic'
import { INTERNAL_CATEGORIES, type WorkEntry } from '../../lib/types'

type RowKey = { sel: string; stage: string }
type RowFilter = 'all' | 'projects' | 'internal'
const keyOf = (r: RowKey) => `${r.sel}|${r.stage}`
const entryKey = (e: WorkEntry) => keyOf({ sel: e.project_id ? `p:${e.project_id}` : `c:${e.category}`, stage: e.stage ?? '' })
const OPTIONS = Array.from({ length: 33 }, (_, i) => i / 4)

/** The full Work (week grid) feature set — embedded on Home. */
export function WeekPanel() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const ws = weekStart(sp.get('w') ?? today())
  const [weekend, setWeekend] = useState(settings().show_weekend)
  const [extra, setExtra] = useState<RowKey[]>([])
  const [addOpen, setAddOpen] = useState(false)
  const [copyOpen, setCopyOpen] = useState(sp.get('copy') === '1')
  const [rowFilter, setRowFilter] = useState<RowFilter>('all')
  const [rowSearch, setRowSearch] = useState('')
  useEffect(() => setExtra([]), [ws])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (sp.get('w') || sp.get('copy')) document.getElementById('week')?.scrollIntoView({ block: 'start' }) }, [])

  const days = weekDays(ws, weekend)
  const locked = isWeekLocked(ws)
  const t = today()
  const entries = entriesOf(u.id, ws, addDays(ws, 6))
  const rows = useMemo(() => {
    const m = new Map<string, RowKey>()
    for (const e of [...entries].sort((a, b) => (a.project_id ?? 'z').localeCompare(b.project_id ?? 'z'))) m.set(entryKey(e), { sel: e.project_id ? `p:${e.project_id}` : `c:${e.category}`, stage: e.stage ?? '' })
    for (const r of extra) m.set(keyOf(r), r)
    return Array.from(m.values())
  }, [entries, extra])

  const go = (n: number) => setSp({ w: addDays(ws, n * 7) })
  const label = (r: RowKey) => (r.sel.startsWith('p:') ? store.get('projects', r.sel.slice(2))?.name ?? 'Project' : r.sel.slice(2))
  const codeOf = (r: RowKey) => (r.sel.startsWith('p:') ? store.get('projects', r.sel.slice(2))?.code ?? '' : '')

  const projectRowCount = rows.filter((r) => r.sel.startsWith('p:')).length
  const internalRowCount = rows.filter((r) => !r.sel.startsWith('p:')).length
  const filteredRows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase()
    return rows.filter((r) => {
      const isP = r.sel.startsWith('p:')
      if (rowFilter === 'projects' && !isP) return false
      if (rowFilter === 'internal' && isP) return false
      if (!q) return true
      const name = label(r).toLowerCase()
      const code = codeOf(r).toLowerCase()
      const stage = (r.stage || 'Internal').toLowerCase()
      return name.includes(q) || code.includes(q) || stage.includes(q)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, rowFilter, rowSearch])

  const setCell = (r: RowKey, d: string, val: number) => {
    const es = entries.filter((e) => e.date === d && entryKey(e) === keyOf(r))
    run(() => {
      if (es.length === 1) {
        if (val === 0) deleteOwnEntry(es[0].id)
        else saveOwnEntry({ ...es[0], hours: val }, es[0].id)
      } else if (es.length === 0 && val > 0) {
        const isP = r.sel.startsWith('p:')
        saveOwnEntry({ date: d, project_id: isP ? r.sel.slice(2) : null, category: isP ? null : r.sel.slice(2), stage: isP ? r.stage : null, hours: val, description: '', location: u.default_location, deliverable: '', deliverable_url: '', stage_completed: false })
      }
    })
  }

  const total = sumH(entries.filter((e) => days.includes(e.date)))

  const cell = (r: RowKey, d: string) => {
    const es = entries.filter((e) => e.date === d && entryKey(e) === keyOf(r))
    const v = sumH(es)
    const cellLocked = locked || d < u.join_date
    const pending = es.some((e) => store.isPending('entries', e.id))
    const isP = r.sel.startsWith('p:')
    const loggedTone = pending
      ? 'border-[var(--orange-border)] bg-[var(--orange-bg)] text-[var(--orange-fg)] ring-1 ring-[var(--orange)]/40'
      : isP
        ? 'border-[var(--brand-btn)]/35 bg-[var(--medium-bg)] text-[var(--medium-fg)] hover:border-[var(--brand-btn)]/70'
        : 'border-[var(--emerald)]/35 bg-[var(--high-bg)] text-[var(--high-fg)] hover:border-[var(--emerald)]/70'

    return cellLocked || es.length > 1 ? (
      <button
        type="button"
        onClick={() => nav(`/day/${d}`)}
        className={cx(
          'h-9 w-full min-w-12 rounded-lg border font-mono-num text-[13px] font-semibold transition',
          v ? loggedTone : 'border-dashed border-[var(--border-soft)] bg-transparent text-[var(--muted-2)] hover:border-[var(--border-hover)] hover:text-[var(--ink)]',
        )}
        title={cellLocked ? 'Locked — tap to request correction' : 'Multiple entries — edit in Day Detail'}
      >
        {v ? fmtH(v) : '–'}
      </button>
    ) : (
      <select
        aria-label={`${label(r)} ${d}`}
        value={v}
        onChange={(e) => setCell(r, d, Number(e.target.value))}
        className={cx(
          'h-9 w-full min-w-12 cursor-pointer appearance-none rounded-lg border text-center font-mono-num text-[13px] font-semibold outline-none transition focus:ring-2 focus:ring-[var(--brand-btn)]/30',
          v ? loggedTone : 'border-dashed border-[var(--border-soft)] bg-[var(--card)] text-[var(--muted-2)] hover:border-[var(--border-hover)] hover:text-[var(--ink)]',
        )}
      >
        {OPTIONS.map((o) => <option key={o} value={o}>{o ? `${o}h` : '–'}</option>)}
      </select>
    )
  }

  return (
    <section id="week" className="space-y-3">
      {/* Header + Week Navigation Bar */}
      <Card pad={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-soft)] px-4 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-bold text-[var(--ink)]">This Week</h2>
              <span className="inline-flex items-center rounded-full border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 py-0.5 font-mono-num text-xs font-semibold text-[var(--ink)]">
                {fmtH(total)} logged
              </span>
              {locked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--orange-border)] bg-[var(--orange-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--orange-fg)]">
                  <Lock size={12} /> Locked
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Project × Stage grid — changes save automatically ·{' '}
              {locked
                ? 'Tap any day header to request a correction'
                : `Locks ${lockAt(ws).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ws !== weekStart(t) && (
              <Button size="sm" variant="outline" onClick={() => setSp({})}>
                Current week
              </Button>
            )}
            <div className="flex items-center gap-1 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-1">
              <button
                type="button"
                onClick={() => go(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--ink)] transition hover:bg-[var(--card)]"
                aria-label="Previous week"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-2.5 text-xs font-semibold text-[var(--ink)] sm:text-sm">
                {fmtDay(days[0])} – {fmtDay(days[days.length - 1])}
              </span>
              <button
                type="button"
                onClick={() => go(1)}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--ink)] transition hover:bg-[var(--card)]"
                aria-label="Next week"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar: All | Projects (Cobalt dot) | Internal (Orange dot) + Search + Count + Show Weekend */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--tile)]/45 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Filter grid rows" className="inline-flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRowFilter('all')}
                className={cx(
                  'inline-flex h-8 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition',
                  rowFilter === 'all'
                    ? 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)]'
                    : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)]',
                )}
              >
                <span>All</span>
                <span className={cx('font-mono-num', rowFilter === 'all' ? 'opacity-85' : 'text-[var(--muted)]')}>{rows.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setRowFilter('projects')}
                className={cx(
                  'inline-flex h-8 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition',
                  rowFilter === 'projects'
                    ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                    : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)]',
                )}
              >
                <span className="h-2 w-2 rounded-full bg-[var(--brand-btn)]" />
                <span>Projects</span>
                <span className="font-mono-num text-[var(--muted)]">{projectRowCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setRowFilter('internal')}
                className={cx(
                  'inline-flex h-8 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition',
                  rowFilter === 'internal'
                    ? 'border-[var(--orange-border)] bg-[var(--orange-bg)] text-[var(--orange-fg)]'
                    : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)]',
                )}
              >
                <span className="h-2 w-2 rounded-full bg-[var(--orange)]" />
                <span>Internal</span>
                <span className="font-mono-num text-[var(--muted)]">{internalRowCount}</span>
              </button>
            </div>

            <div className="relative w-full sm:w-56">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="text"
                aria-label="Filter week rows"
                value={rowSearch}
                onChange={(e) => setRowSearch(e.target.value)}
                placeholder="Filter rows..."
                className="h-8 w-full rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] pl-8 pr-7 text-xs text-[var(--ink)] outline-none transition placeholder:text-[var(--muted-2)] focus:border-[var(--brand-btn)]"
              />
              {rowSearch && (
                <button
                  type="button"
                  aria-label="Clear row search"
                  onClick={() => setRowSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-num text-xs font-medium text-[var(--muted)]">
              Showing {filteredRows.length} of {rows.length} row{rows.length === 1 ? '' : 's'}
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--muted)]">
              <span>Weekend</span>
              <Toggle checked={weekend} onChange={setWeekend} />
            </label>
          </div>
        </div>
      </Card>

      {locked && (
        <Info tone="amber" icon={<Lock size={15} className="mt-0.5 shrink-0" />}>
          This week is locked. Tap any day header or cell to request a correction.
        </Info>
      )}

      {/* Phones: days stacked vertically */}
      <div className="space-y-2 md:hidden">
        {days.map((d) => {
          const dayTotal = sumH(entries.filter((e) => e.date === d))
          return (
            <Card key={d} pad={false} className={cx(d > t && 'opacity-65', d === t && 'border-[var(--brand-btn)]/50')}>
              <button
                type="button"
                onClick={() => nav(`/day/${d}`)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left transition hover:bg-[var(--tile)]/50"
              >
                <span className={cx('text-sm font-semibold', d === t ? 'text-[var(--medium-fg)]' : 'text-[var(--ink)]')}>
                  {fmtDay(d)}
                  {d === t && (
                    <span className="ml-2 rounded-full bg-[var(--brand-btn)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-on-action)]">
                      Today
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1 font-mono-num text-sm font-bold text-[var(--ink)]">
                  {fmtH(dayTotal)}
                  <ChevronRight size={15} className="text-[var(--muted)]" />
                </span>
              </button>
              {filteredRows.length > 0 && (
                <div className="border-t border-[var(--border-soft)] px-4 py-1">
                  {filteredRows.map((r) => (
                    <div key={keyOf(r)} className="flex items-center gap-3 py-1.5">
                      <span
                        className={cx(
                          'h-2 w-2 shrink-0 rounded-full',
                          r.sel.startsWith('p:') ? 'bg-[var(--brand-btn)]' : 'bg-[var(--orange)]',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-[var(--ink)]">{label(r)}</div>
                        <div className="text-xs text-[var(--muted)]">{r.stage || 'Internal'}</div>
                      </div>
                      <div className="w-20 shrink-0">{cell(r, d)}</div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )
        })}
        {rows.length === 0 && (
          <p className="py-3 text-center text-sm text-[var(--muted)]">No work logged this week yet. Add a project row to start.</p>
        )}
        {rows.length > 0 && filteredRows.length === 0 && (
          <div className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--card)] p-4 text-center">
            <p className="text-sm text-[var(--muted)]">No rows match the current filter.</p>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => { setRowFilter('all'); setRowSearch('') }}>
              Reset filter
            </Button>
          </div>
        )}
      </div>

      {/* Tablets / desktop: project × day table */}
      <Card pad={false} className="hidden overflow-hidden md:block">
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-soft)] bg-[var(--tile)]/70 text-xs text-[var(--muted)]">
                <th className="sticky left-0 z-10 w-[200px] bg-[var(--tile)] px-3.5 py-2.5 text-left font-semibold lg:w-[230px]">
                  Project / Stage
                </th>
                {days.map((d) => {
                  const isToday = d === t
                  const daySum = sumH(entries.filter((e) => e.date === d))
                  return (
                    <th key={d} className={cx('px-1 py-2 text-center font-semibold', d > t && 'opacity-75')}>
                      <button
                        type="button"
                        onClick={() => nav(`/day/${d}`)}
                        title={`Open Day Detail for ${fmtDay(d)}`}
                        className={cx(
                          'inline-flex w-full max-w-[78px] flex-col items-center justify-center rounded-[10px] border px-2 py-1 transition active:scale-[0.98]',
                          isToday
                            ? 'border-[var(--brand-btn)]/45 bg-[var(--medium-bg)] text-[var(--medium-fg)] hover:border-[var(--brand-btn)]'
                            : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--brand-btn)]/50 hover:bg-[var(--medium-bg)]/50',
                        )}
                      >
                        <span className="text-xs font-semibold leading-tight">
                          {DOW_SHORT[days.indexOf(d) % 7]}
                          {isToday && ' · Today'}
                        </span>
                        <span className="font-mono-num text-[13px] font-bold leading-tight">
                          {Number(d.slice(8))}
                          {daySum > 0 && (
                            <span className="ml-1 text-xs font-medium opacity-75">({fmtH(daySum)})</span>
                          )}
                        </span>
                      </button>
                    </th>
                  )
                })}
                <th className="w-[84px] px-3 py-2.5 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={days.length + 2} className="px-4 py-8 text-center text-sm text-[var(--muted)]">
                    No work logged this week yet. Click <b>Add Project Row</b> below to start logging.
                  </td>
                </tr>
              )}
              {rows.length > 0 && filteredRows.length === 0 && (
                <tr>
                  <td colSpan={days.length + 2} className="px-4 py-7 text-center">
                    <p className="text-sm text-[var(--muted)]">No project or internal rows match your filter.</p>
                    <Button size="sm" variant="outline" className="mt-2.5" onClick={() => { setRowFilter('all'); setRowSearch('') }}>
                      Clear filter
                    </Button>
                  </td>
                </tr>
              )}
              {filteredRows.map((r, rIdx) => {
                const rowEntries = entries.filter((e) => entryKey(e) === keyOf(r) && days.includes(e.date))
                const isP = r.sel.startsWith('p:')
                return (
                  <tr key={keyOf(r)} className="border-t border-[var(--border-soft)] transition hover:bg-[var(--tile)]/30">
                    <td className="sticky left-0 z-10 bg-[var(--card)] px-3.5 py-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={cx(
                            'h-2.5 w-2.5 shrink-0 rounded-full',
                            isP ? 'bg-[var(--brand-btn)]' : 'bg-[var(--orange)]',
                          )}
                        />
                        <div className="min-w-0">
                          <div className="max-w-[165px] truncate text-[13px] font-semibold text-[var(--ink)] lg:max-w-[195px]">
                            {label(r)}
                          </div>
                          <div className="truncate text-xs text-[var(--muted)]">
                            {codeOf(r) ? `${codeOf(r)} · ` : ''}
                            {r.stage || 'Internal'}
                          </div>
                        </div>
                      </div>
                    </td>
                    {days.map((d, cIdx) => (
                      <td
                        key={d}
                        data-wv-cell={`${rIdx}:${cIdx}`}
                        onKeyDown={(e) => {
                          let nr = rIdx
                          let nc = cIdx
                          if (e.key === 'ArrowRight') nc += 1
                          else if (e.key === 'ArrowLeft') nc -= 1
                          else if (e.altKey && e.key === 'ArrowDown') nr += 1
                          else if (e.altKey && e.key === 'ArrowUp') nr -= 1
                          else return
                          const next = e.currentTarget.closest('tbody')?.querySelector<HTMLElement>(`[data-wv-cell="${nr}:${nc}"] select, [data-wv-cell="${nr}:${nc}"] button`)
                          if (next) { e.preventDefault(); next.focus() }
                        }}
                        className={cx('px-1 py-1.5 text-center', d > t && 'opacity-75')}
                      >
                        {cell(r, d)}
                      </td>
                    ))}
                    <td className="px-3 text-right font-mono-num text-[13px] font-bold text-[var(--ink)]">
                      {fmtH(sumH(rowEntries))}
                    </td>
                  </tr>
                )
              })}
              <tr className="border-t-2 border-[var(--border-soft)] bg-[var(--tile)]/75 text-xs">
                <td className="sticky left-0 z-10 bg-[var(--tile)] px-3.5 py-2.5 font-semibold text-[var(--muted)]">
                  Day total
                </td>
                {days.map((d) => (
                  <td key={d} className="text-center font-mono-num font-bold text-[var(--ink)]">
                    {fmtH(sumH(entries.filter((e) => e.date === d)))}
                  </td>
                ))}
                <td className="px-3 text-right font-mono-num text-[14px] font-bold text-[var(--ink)]">{fmtH(total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Unified Multi-Color Desktop Footer Bar */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] px-3.5 py-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Weekly Total</span>
              <span className="font-mono-num text-xl font-bold text-[var(--ink)]">{fmtH(total)}</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <InfoIcon size={14} className="shrink-0 text-[var(--medium-fg)]" />
              Flexible hours supported — cell changes auto-save.
            </span>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            {!locked && (
              <Button variant="warning" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
                Add Project Row
              </Button>
            )}
            <Button variant="outline" icon={<Copy size={15} />} disabled={locked} onClick={() => setCopyOpen(true)}>
              Copy Week
            </Button>
            <Button
              variant="success"
              icon={<Check size={15} />}
              onClick={() => toast(store.status.mode === 'cloud' && !store.status.online ? 'Saved on device · Pending Sync' : 'Week saved')}
            >
              Save Week
            </Button>
          </div>
        </div>
      </Card>

      <AddRowModal open={addOpen} onClose={() => setAddOpen(false)} onAdd={(r) => { setExtra((x) => [...x, r]); setAddOpen(false) }} />
      <CopyWeekModal open={copyOpen} onClose={() => { setCopyOpen(false); if (sp.get('copy')) setSp({ w: ws }) }} target={ws} />
    </section>
  )
}

/** Old /week links land on Home, keeping ?w= and ?copy=. */
export default function WeekView() {
  const loc = useLocation()
  return <Navigate to={{ pathname: '/', search: loc.search, hash: '' }} replace />
}

function AddRowModal({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (r: RowKey) => void }) {
  const store = useStore()
  const u = currentUser()!
  const [sel, setSel] = useState('')
  const [stage, setStage] = useState('')
  const p = sel.startsWith('p:') ? store.get('projects', sel.slice(2)) : undefined
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add project row"
      footer={
        <Button
          variant="primary"
          block
          icon={<Plus size={15} />}
          disabled={!sel || (sel.startsWith('p:') && !stage)}
          onClick={() => { onAdd({ sel, stage: p ? stage : '' }); setSel(''); setStage('') }}
        >
          Add Row
        </Button>
      }
    >
      <div className="space-y-3">
        <Field label="Project" required>
          <Select value={sel} onChange={(e) => { setSel(e.target.value); setStage('') }}>
            <option value="">Select project or category</option>
            <optgroup label="Your projects">{assignedProjects(u.id).map((x) => <option key={x.id} value={`p:${x.id}`}>{x.code} — {x.name}</option>)}</optgroup>
            <optgroup label="Internal">{INTERNAL_CATEGORIES.map((c) => <option key={c} value={`c:${c}`}>{c}</option>)}</optgroup>
          </Select>
        </Field>
        {p && (
          <Field label="Stage" required>
            <Select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">Select stage</option>
              {templateStages(p).map((s) => <option key={s.name}>{s.name}</option>)}
            </Select>
          </Field>
        )}
      </div>
    </Modal>
  )
}

function CopyWeekModal({ open, onClose, target }: { open: boolean; onClose: () => void; target: string }) {
  const u = currentUser()!
  const weeks = [1, 2, 3, 4].map((n) => addDays(target, -7 * n))
  const doCopy = (src: string) => {
    const srcEntries = entriesOf(u.id, src, addDays(src, 6))
    const existing = entriesOf(u.id, target, addDays(target, 6))
    const assigned = new Set(assignedProjects(u.id).map((p) => p.id))
    let n = 0, skipped = 0
    run(() => {
      for (const e of srcEntries) {
        const dd = addDays(target, daysBetween(src, e.date))
        if (dd < u.join_date || (e.project_id && !assigned.has(e.project_id)) || existing.some((x) => x.date === dd && entryKey(x) === entryKey(e))) { skipped++; continue }
        saveOwnEntry({ date: dd, project_id: e.project_id, category: e.category, stage: e.stage, hours: e.hours, description: e.description, location: e.location, deliverable: '', deliverable_url: '', stage_completed: false })
        n++
      }
    })
    toast(n ? `Copied ${n} entr${n === 1 ? 'y' : 'ies'} — adjust as needed${skipped ? ` (${skipped} skipped)` : ''}` : 'Nothing new to copy from that week', n ? 'ok' : 'warn')
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="Copy Week">
      <p className="mb-3 text-sm text-[var(--muted)]">Pick a previous week to pull into the week of {fmtDate(target, true)}. Cells that already have time are kept.</p>
      <div className="divide-y divide-[var(--border-soft)]">
        {weeks.map((w) => {
          const es = entriesOf(u.id, w, addDays(w, 6))
          return (
            <button
              type="button"
              key={w}
              disabled={!es.length}
              onClick={() => doCopy(w)}
              className="flex w-full items-center justify-between px-2 py-3 text-left text-sm transition hover:bg-[var(--tile)] disabled:opacity-40"
            >
              <span>
                <b className="text-[var(--ink)]">{fmtDate(w)} – {fmtDate(addDays(w, 4))}</b>
                <span className="block text-xs text-[var(--muted)]">{es.length} entries</span>
              </span>
              <b className="font-mono-num text-[var(--ink)]">{fmtH(sumH(es))}</b>
            </button>
          )
        })}
      </div>
    </Modal>
  )
}
