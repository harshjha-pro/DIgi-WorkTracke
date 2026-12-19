import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  CheckCircle2, ChevronLeft, ChevronRight, Clock, CloudUpload, Copy, ExternalLink,
  FileEdit, Lock, MapPin, PackageCheck, Pencil, Plane, Plus, Trash2,
} from 'lucide-react'
import { Button, Card, Confirm, Empty, Info, Page, Pill, Progress, cx, run, useStore } from '../../ui/kit'
import { currentUser, deleteOwnEntry } from '../../lib/actions'
import { addDays, fmtDate, fmtDateTime, fmtLongDay, today, weekStart } from '../../lib/dates'
import { approvedLeaveOn, entriesOf, entriesOn, fmtH, isDateLocked, lockAt, projectLabel, sumH } from '../../lib/logic'

type KindFilter = 'all' | 'project' | 'internal'

export default function DayDetail() {
  const store = useStore()
  const u = currentUser()!
  const { date = today() } = useParams()
  const nav = useNavigate()
  const [del, setDel] = useState<string | null>(null)
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')

  const entries = entriesOn(u.id, date).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const locked = isDateLocked(date)
  const leave = approvedLeaveOn(u.id, date)
  const future = date > today()
  const t = today()
  const corrections = store.all('corrections').filter((c) => c.employee_id === u.id && c.date === date).sort((a, b) => b.created_at.localeCompare(a.created_at))

  const projectEntries = entries.filter((e) => Boolean(e.project_id))
  const internalEntries = entries.filter((e) => !e.project_id)
  const filteredEntries = kindFilter === 'project' ? projectEntries : kindFilter === 'internal' ? internalEntries : entries

  const totalHours = sumH(entries)
  const projectHours = sumH(projectEntries)
  const internalHours = sumH(internalEntries)

  const recentBefore = entriesOf(u.id, addDays(date, -30), addDays(date, -1)).sort((a, b) => b.date.localeCompare(a.date))
  const prevDayWithEntries = recentBefore[0]?.date ?? null

  const barTone =
    totalHours > 10
      ? { color: 'var(--low-fg)', label: 'Over 10h logged' }
      : totalHours >= 6
        ? { color: 'var(--emerald)', label: totalHours <= 8 ? 'Target range (6–8h)' : 'Full day logged' }
        : { color: 'var(--orange)', label: totalHours === 0 ? 'No hours logged' : 'Under 6h target' }

  return (
    <Page title="Day Detail" subtitle={fmtLongDay(date)} back>
      <div className="w-full space-y-5">
        {/* Top Date Navigator Bar */}
        <Card className="p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => nav(`/day/${addDays(date, -1)}`, { replace: true })}
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--card)]"
                aria-label="Previous day"
              >
                <ChevronLeft size={18} />
              </button>
              <div className="px-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-[var(--ink)] sm:text-lg">{fmtLongDay(date)}</h2>
                  {date === t && (
                    <span className="rounded-full bg-[var(--brand-btn)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-on-action)]">
                      Today
                    </span>
                  )}
                  {locked && (
                    <Pill tone="Locked"><Lock size={11} /> Locked</Pill>
                  )}
                  {future && (
                    <span className="rounded-full border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 py-0.5 text-xs font-medium text-[var(--muted)]">
                      Upcoming
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => nav(`/day/${addDays(date, 1)}`, { replace: true })}
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--card)]"
                aria-label="Next day"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {date !== t && (
              <Button size="sm" variant="outline" onClick={() => nav(`/day/${t}`, { replace: true })}>
                Jump to Today
              </Button>
            )}
          </div>
        </Card>

        {/* 12-Column Desktop Layout */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 4 Columns: Day Status Summary + Filters + Quick Actions */}
          <div className="space-y-4 lg:col-span-4">
            <Card title="Day Status Summary" className="space-y-4">
              <div className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--medium-bg)]/55 p-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--brand-btn)] text-[var(--ink-on-action)]">
                    <Clock size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono-num text-3xl font-bold leading-none text-[var(--ink)]">{fmtH(totalHours)}</div>
                    <div className="mt-1 text-xs font-medium text-[var(--muted)]">
                      Total Hours · {entries.length} entr{entries.length === 1 ? 'y' : 'ies'}
                    </div>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  <Progress value={Math.min(1, totalHours / 8)} color={barTone.color} />
                  <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                    <span className="font-medium">{barTone.label}</span>
                    <span className="font-mono-num">8h benchmark</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/55 p-3">
                  <div className="flex items-center gap-1.5 text-[var(--muted)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--brand-btn)]" />
                    <span>Project</span>
                  </div>
                  <div className="mt-1 font-mono-num text-base font-bold text-[var(--ink)]">{fmtH(projectHours)}</div>
                </div>
                <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/55 p-3">
                  <div className="flex items-center gap-1.5 text-[var(--muted)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--orange)]" />
                    <span>Internal</span>
                  </div>
                  <div className="mt-1 font-mono-num text-base font-bold text-[var(--ink)]">{fmtH(internalHours)}</div>
                </div>
              </div>

              {leave && (
                <Info icon={<Plane size={15} className="mt-0.5 shrink-0" />}>
                  On approved {leave.type === 'Half Day' ? `half-day (${leave.session})` : ''} leave — {leave.reason}.
                </Info>
              )}

              {locked ? (
                <Info tone="amber" icon={<Lock size={15} className="mt-0.5 shrink-0" />}>
                  This week locked on {lockAt(weekStart(date)).toLocaleString()}. Edits now go through Request Correction.
                </Info>
              ) : !future && (
                <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/45 px-3 py-2.5 text-xs text-[var(--muted)]">
                  Editable until{' '}
                  <b className="text-[var(--ink)]">
                    {lockAt(weekStart(date)).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' })}
                  </b>
                  .
                </div>
              )}
            </Card>

            {/* Multi-Color Filter Pills */}
            <Card title="Filter Entries" className="space-y-2.5">
              <div role="group" aria-label="Filter day entries" className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setKindFilter('all')}
                  className={cx(
                    'inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition',
                    kindFilter === 'all'
                      ? 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)]'
                      : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)]',
                  )}
                >
                  <span>All</span>
                  <span className={cx('font-mono-num', kindFilter === 'all' ? 'opacity-85' : 'text-[var(--muted)]')}>{entries.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setKindFilter('project')}
                  className={cx(
                    'inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition',
                    kindFilter === 'project'
                      ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                      : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)]',
                  )}
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--brand-btn)]" />
                  <span>Project</span>
                  <span className="font-mono-num text-[var(--muted)]">{projectEntries.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setKindFilter('internal')}
                  className={cx(
                    'inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition',
                    kindFilter === 'internal'
                      ? 'border-[var(--orange-border)] bg-[var(--orange-bg)] text-[var(--orange-fg)]'
                      : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)]',
                  )}
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--orange)]" />
                  <span>Internal</span>
                  <span className="font-mono-num text-[var(--muted)]">{internalEntries.length}</span>
                </button>
              </div>
            </Card>

            {/* Quick Actions */}
            <Card title="Quick Actions" className="space-y-2.5">
              {!locked && date >= u.join_date ? (
                <>
                  <Button variant="primary" block icon={<Plus size={16} />} onClick={() => nav(`/add?date=${date}`)}>
                    Add Work
                  </Button>
                  <Button
                    variant="warning"
                    block
                    icon={<Copy size={15} />}
                    disabled={!prevDayWithEntries}
                    onClick={() => prevDayWithEntries && nav(`/add?date=${date}&copyDay=${prevDayWithEntries}`)}
                  >
                    {prevDayWithEntries ? `Copy Previous Day (${fmtDate(prevDayWithEntries)})` : 'Copy Previous Day'}
                  </Button>
                  <Button variant="outline" block icon={<FileEdit size={15} />} onClick={() => nav(`/correction?kind=add&date=${date}`)}>
                    Request Correction
                  </Button>
                  {entries.length > 0 && (
                    <Button variant="outline" size="sm" block icon={<Copy size={14} />} onClick={() => nav(`/add?copyDay=${date}`)}>
                      Copy this day to another date
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button variant="warning" block icon={<FileEdit size={16} />} onClick={() => nav(`/correction?kind=add&date=${date}`)}>
                    Request Correction
                  </Button>
                  {entries.length > 0 && (
                    <Button variant="outline" block icon={<Copy size={15} />} onClick={() => nav(`/add?copyDay=${date}`)}>
                      Copy this day to another date
                    </Button>
                  )}
                </>
              )}
            </Card>
          </div>

          {/* Right 8 Columns: Full-Width Entries List + Corrections */}
          <div className="space-y-4 lg:col-span-8">
            <Card
              title={
                <div className="flex items-center gap-2">
                  <span>Work Entries</span>
                  <span className="rounded-full bg-[var(--tile)] px-2.5 py-0.5 font-mono-num text-xs font-semibold text-[var(--ink)]">
                    {filteredEntries.length}
                  </span>
                </div>
              }
              action={
                kindFilter !== 'all' && (
                  <Button size="sm" variant="outline" onClick={() => setKindFilter('all')}>
                    Show all
                  </Button>
                )
              }
            >
              {entries.length === 0 ? (
                <Empty
                  title="No work logged"
                  text={future ? 'This day is in the future.' : leave ? 'You were on leave.' : 'Nothing has been logged for this day yet.'}
                  action={!locked && date >= u.join_date && (
                    <Button size="sm" variant="primary" icon={<Plus size={14} />} onClick={() => nav(`/add?date=${date}`)}>
                      Add work
                    </Button>
                  )}
                />
              ) : filteredEntries.length === 0 ? (
                <Empty
                  title="No matching entries"
                  text={`No ${kindFilter === 'project' ? 'project' : 'internal'} entries logged on this date.`}
                  action={<Button size="sm" variant="outline" onClick={() => setKindFilter('all')}>Show all entries</Button>}
                />
              ) : (
                <div className="space-y-3">
                  {filteredEntries.map((e) => {
                    const pending = store.isPending('entries', e.id)
                    const isP = Boolean(e.project_id)
                    return (
                      <div
                        key={e.id}
                        className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--tile)]/35 p-4 transition hover:border-[var(--border-hover)]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cx(
                                  'h-2.5 w-2.5 shrink-0 rounded-full',
                                  isP ? 'bg-[var(--brand-btn)]' : 'bg-[var(--orange)]',
                                )}
                              />
                              <h3 className="text-[15px] font-semibold text-[var(--ink)]">{projectLabel(e)}</h3>
                              {e.stage ? (
                                <span className="inline-flex items-center rounded-[8px] border border-[var(--brand-btn)]/25 bg-[var(--medium-bg)] px-2 py-0.5 text-xs font-medium text-[var(--medium-fg)]">
                                  {e.stage}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-[8px] border border-[var(--orange-border)] bg-[var(--orange-bg)] px-2 py-0.5 text-xs font-medium text-[var(--orange-fg)]">
                                  Internal work
                                </span>
                              )}
                              {e.stage_completed && (
                                <span className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--emerald)]/30 bg-[var(--high-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--high-fg)]">
                                  <CheckCircle2 size={12} /> Stage completed
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--ink)]">
                                <MapPin size={12} className="text-[var(--muted)]" /> {e.location}
                              </span>
                              {e.description && <span>· {e.description}</span>}
                            </div>

                            {(e.deliverable || e.deliverable_url) && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                {e.deliverable && (
                                  <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--emerald)]/30 bg-[var(--high-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--high-fg)]">
                                    <PackageCheck size={13} /> {e.deliverable}
                                  </span>
                                )}
                                {e.deliverable_url && (
                                  <a
                                    href={e.deliverable_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--brand-btn)]/30 bg-[var(--medium-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--medium-fg)] transition hover:border-[var(--brand-btn)]"
                                  >
                                    <ExternalLink size={13} /> Open deliverable proof
                                  </a>
                                )}
                              </div>
                            )}

                            {e.updated_by_role === 'admin' && (
                              <div className="text-xs font-medium text-[var(--medium-fg)]">
                                Modified by Admin — {e.updated_by_name} · {fmtDateTime(e.updated_at)}
                              </div>
                            )}
                            {pending && (
                              <div className="pt-0.5">
                                <Pill tone="Pending Sync"><CloudUpload size={11} /> Pending Sync</Pill>
                              </div>
                            )}
                          </div>

                          <span className="shrink-0 rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] px-3 py-1.5 font-mono-num text-[15px] font-bold text-[var(--ink)]">
                            {fmtH(e.hours)}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-soft)] pt-3">
                          {!locked ? (
                            <>
                              <Button size="sm" variant="primary" icon={<Pencil size={13} />} onClick={() => nav(`/add?edit=${e.id}`)}>
                                Edit
                              </Button>
                              <Button size="sm" variant="warning" icon={<Copy size={13} />} onClick={() => nav(`/add?copy=${e.id}`)}>
                                Copy
                              </Button>
                              <Button size="sm" variant="danger" icon={<Trash2 size={13} />} onClick={() => setDel(e.id)}>
                                Delete
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button size="sm" variant="warning" icon={<FileEdit size={13} />} onClick={() => nav(`/correction?kind=edit&entry=${e.id}&date=${date}`)}>
                                Request Correction
                              </Button>
                              <Button size="sm" variant="outline" icon={<Copy size={13} />} onClick={() => nav(`/add?copy=${e.id}`)}>
                                Copy
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>

            {corrections.length > 0 && (
              <Card title="Correction Requests">
                <div className="divide-y divide-[var(--border-soft)]">
                  {corrections.map((c) => (
                    <div key={c.id} className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <b className="capitalize text-[var(--ink)]">
                          {c.kind === 'add' ? 'Add missing entry' : c.kind === 'delete' ? 'Remove entry' : 'Change entry'}
                        </b>
                        <div className="text-xs text-[var(--muted)]">{c.reason}</div>
                        {c.admin_comment && (
                          <div className="mt-0.5 text-xs font-medium text-[var(--low-fg)]">Admin: {c.admin_comment}</div>
                        )}
                      </div>
                      <Pill>{c.status}</Pill>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>

      <Confirm
        open={!!del}
        title="Delete entry?"
        text="This removes the entry from your log."
        danger
        confirmLabel="Delete"
        onClose={() => setDel(null)}
        onConfirm={() => {
          run(() => deleteOwnEntry(del!), 'Entry deleted')
          setDel(null)
        }}
      />
    </Page>
  )
}
