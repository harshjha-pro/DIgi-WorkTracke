import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarClock, CheckCircle2, FileEdit, History, Lock, Send, ShieldAlert } from 'lucide-react'
import { Button, Card, Field, Info, Input, Page, Segmented, Select, Textarea, cx, run, useStore } from '../../ui/kit'
import { currentUser, requestCorrection } from '../../lib/actions'
import { addDays, fmtDate, fmtLongDay, isWeekend, today } from '../../lib/dates'
import { assignedProjects, entriesOn, fmtH, isDateLocked, projectLabel, settings, templateStages } from '../../lib/logic'
import { INTERNAL_CATEGORIES, type CorrectionKind } from '../../lib/types'

type HistoryFilter = 'All' | 'Pending' | 'Approved' | 'Rejected'

export default function Correction() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const date = sp.get('date') ?? today()
  const dayEntries = entriesOn(u.id, date)
  const [kind, setKind] = useState<CorrectionKind>((sp.get('kind') as CorrectionKind) || (dayEntries.length ? 'edit' : 'add'))
  const [entryId, setEntryId] = useState(sp.get('entry') ?? dayEntries[0]?.id ?? '')
  const entry = store.get('entries', entryId)
  const [sel, setSel] = useState(entry ? (entry.project_id ? `p:${entry.project_id}` : `c:${entry.category}`) : '')
  const [stage, setStage] = useState(entry?.stage ?? '')
  const [hours, setHours] = useState(entry ? String(entry.hours) : '')
  const [description, setDescription] = useState(entry?.description ?? '')
  const [deliverable, setDeliverable] = useState(entry?.deliverable ?? '')
  const [location, setLocation] = useState(entry?.location ?? u.default_location)
  const [reason, setReason] = useState('')
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('All')

  const pickEntry = (id: string) => {
    setEntryId(id)
    const e = store.get('entries', id)
    if (e) {
      setSel(e.project_id ? `p:${e.project_id}` : `c:${e.category}`)
      setStage(e.stage ?? '')
      setHours(String(e.hours))
      setDescription(e.description)
      setDeliverable(e.deliverable)
      setLocation(e.location)
    }
  }
  const p = sel.startsWith('p:') ? store.get('projects', sel.slice(2)) : undefined
  const projects = assignedProjects(u.id)

  const submit = () => {
    const ok = run(
      () =>
        requestCorrection({
          kind,
          date,
          entry_id: kind === 'add' ? null : entryId || null,
          reason,
          proposed:
            kind === 'delete'
              ? null
              : {
                  project_id: p ? p.id : null,
                  category: p ? null : sel.slice(2) || null,
                  stage: p ? stage : null,
                  hours: Number(hours),
                  description,
                  deliverable,
                  location,
                },
        }),
      'Correction request sent to Admin',
    )
    if (ok) nav(`/day/${date}`, { replace: true })
  }

  const recentLockedDays = Array.from({ length: 21 }, (_, i) => addDays(today(), -(i + 1)))
    .filter((d) => d >= u.join_date && !isWeekend(d) && isDateLocked(d))
    .slice(0, 6)

  const myCorrections = store
    .all('corrections')
    .filter((c) => c.employee_id === u.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  const filteredCorrections = myCorrections.filter((c) => historyFilter === 'All' || c.status === historyFilter)

  const corrCounts = {
    All: myCorrections.length,
    Pending: myCorrections.filter((c) => c.status === 'Pending').length,
    Approved: myCorrections.filter((c) => c.status === 'Approved').length,
    Rejected: myCorrections.filter((c) => c.status === 'Rejected').length,
  }

  const filterPillClass = (f: HistoryFilter, active: boolean) => {
    if (!active) return 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--tile)] hover:border-[var(--border-hover)]'
    if (f === 'Pending') return 'border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))] font-semibold'
    if (f === 'Approved') return 'border-[var(--emerald)]/40 bg-[var(--high-bg)] text-[var(--high-fg)] font-semibold'
    if (f === 'Rejected') return 'border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)] font-semibold'
    return 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] font-semibold'
  }

  return (
    <Page
      title="Request Correction"
      subtitle={`Locked day adjustment for ${fmtLongDay(date)}`}
      back
      actions={
        <Button type="button" size="sm" variant="outline" icon={<CalendarClock size={15} />} onClick={() => nav(`/day/${date}`)}>
          View Day Log
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 7 cols: Correction Request Form */}
        <div className="space-y-4 lg:col-span-7">
          <Info tone="amber" icon={<Lock size={15} className="mt-0.5 shrink-0" />}>
            The week is locked. Describe the fix — Admin reviews it and applies the change. Every change is recorded in the audit trail.
          </Info>

          <Card
            title={
              <span className="flex items-center gap-2">
                <FileEdit size={17} className="text-[var(--orange-fg,var(--warn-fg))]" />
                <span>Correction Request Details</span>
              </span>
            }
            className="space-y-4"
          >
            <Field label="Action Type" required asGroup>
              <Segmented
                value={kind}
                onChange={setKind}
                size="sm"
                options={[
                  ...(dayEntries.length ? [{ value: 'edit' as const, label: 'Change entry' }] : []),
                  { value: 'add' as const, label: 'Add missing entry' },
                  ...(dayEntries.length ? [{ value: 'delete' as const, label: 'Remove entry' }] : []),
                ]}
              />
            </Field>

            {kind !== 'add' && (
              <Field label="Target Entry" required>
                <Select value={entryId} onChange={(e) => pickEntry(e.target.value)}>
                  {dayEntries.map((e) => (
                    <option key={e.id} value={e.id}>
                      {projectLabel(e)} · {e.stage ?? 'Internal'} · {fmtH(e.hours)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            {kind !== 'delete' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label={kind === 'edit' ? 'Corrected project' : 'Project'} required className={!p ? 'md:col-span-2' : ''}>
                  <Select
                    value={sel}
                    onChange={(e) => {
                      setSel(e.target.value)
                      setStage('')
                    }}
                  >
                    <option value="">Select</option>
                    <optgroup label="Your projects">
                      {projects.map((x) => (
                        <option key={x.id} value={`p:${x.id}`}>
                          {x.code} — {x.name}
                        </option>
                      ))}
                    </optgroup>
                    {entry?.project_id && !projects.some((x) => x.id === entry.project_id) && (
                      <option value={`p:${entry.project_id}`}>{projectLabel(entry)}</option>
                    )}
                    <optgroup label="Internal">
                      {INTERNAL_CATEGORIES.map((c) => (
                        <option key={c} value={`c:${c}`}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  </Select>
                </Field>

                {p && (
                  <Field label="Stage" required>
                    <Select value={stage} onChange={(e) => setStage(e.target.value)}>
                      <option value="">Select stage</option>
                      {templateStages(p).map((s) => (
                        <option key={s.name}>{s.name}</option>
                      ))}
                    </Select>
                  </Field>
                )}

                <Field label="Hours" required hint="0.25 – 8, in 15-minute steps">
                  <Select value={hours} onChange={(e) => setHours(e.target.value)}>
                    <option value="">Select</option>
                    {Array.from({ length: 32 }, (_, i) => (i + 1) / 4).map((h) => (
                      <option key={h} value={h}>
                        {fmtH(h)}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Location">
                  <Select value={location} onChange={(e) => setLocation(e.target.value)} disabled={!u.location_editable}>
                    {[...new Set([...settings().locations, location])].map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </Select>
                </Field>

                <Field label="Description">
                  <Input maxLength={150} placeholder="Brief summary of work" value={description} onChange={(e) => setDescription(e.target.value)} />
                </Field>

                <Field label="Deliverable">
                  <Input maxLength={150} placeholder="Output or artifact" value={deliverable} onChange={(e) => setDeliverable(e.target.value)} />
                </Field>
              </div>
            )}

            <Field label="Reason for Correction" required hint="e.g. “I forgot to add 3 hours to Wednesday”">
              <Textarea rows={3} maxLength={250} placeholder="Explain why this locked log needs updating..." value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>

            <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-soft)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" variant="outline" onClick={() => nav(-1)}>
                Cancel
              </Button>
              <Button type="button" variant="warning" size="lg" icon={<Send size={15} />} onClick={submit}>
                Submit Correction
              </Button>
            </div>
          </Card>
        </div>

        {/* Right 5 cols: Locked Days, Guidance & Correction History */}
        <div className="space-y-4 lg:col-span-5">
          <Card
            title={
              <span className="flex items-center gap-2">
                <ShieldAlert size={17} className="text-[var(--brand-btn)]" />
                <span>Selected Day &amp; Locked Weeks</span>
              </span>
            }
            className="space-y-3"
          >
            <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ink)]">{fmtLongDay(date)}</span>
                <span className="font-mono-num font-semibold text-[var(--medium-fg)]">{dayEntries.length} entry(s)</span>
              </div>
              {dayEntries.length === 0 ? (
                <p className="mt-1.5 text-xs text-[var(--muted)]">No existing entries logged on this date.</p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {dayEntries.map((e) => (
                    <div key={e.id} className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--card)] px-2.5 py-1.5 text-xs">
                      <span className="truncate font-medium text-[var(--ink)]">
                        {projectLabel(e)} {e.stage ? `· ${e.stage}` : ''}
                      </span>
                      <span className="font-mono-num shrink-0 font-semibold text-[var(--ink)]">{fmtH(e.hours)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {recentLockedDays.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-semibold text-[var(--muted)]">Recent Locked Weekdays</div>
                <div className="grid grid-cols-2 gap-2">
                  {recentLockedDays.map((d) => {
                    const count = entriesOn(u.id, d).length
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => nav(`/day/${d}`)}
                        className="flex items-center justify-between rounded-[10px] border border-[var(--border-soft)] bg-[var(--panel)] px-2.5 py-2 text-left text-xs transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
                      >
                        <span className="font-medium text-[var(--ink)]">{fmtDate(d)}</span>
                        <span className="font-mono-num text-[var(--muted)]">{count} log(s)</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <History size={17} className="text-[var(--muted)]" />
                <span>Correction History</span>
              </span>
            }
            className="space-y-3"
          >
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter correction history by status">
              {(['All', 'Pending', 'Approved', 'Rejected'] as HistoryFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={historyFilter === f}
                  onClick={() => setHistoryFilter(f)}
                  className={cx('inline-flex h-8 items-center gap-1 rounded-[9px] border px-2.5 text-xs transition', filterPillClass(f, historyFilter === f))}
                >
                  <span>{f}</span>
                  <span className="font-mono-num opacity-80">({corrCounts[f]})</span>
                </button>
              ))}
            </div>

            {filteredCorrections.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--muted)]">No correction requests match this status.</p>
            ) : (
              <div className="scroll-thin max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {filteredCorrections.slice(0, 10).map((c) => {
                  const statusCls =
                    c.status === 'Pending'
                      ? 'border border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))]'
                      : c.status === 'Approved'
                        ? 'bg-[var(--high-bg)] text-[var(--high-fg)]'
                        : 'border border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)]'
                  return (
                    <div key={c.id} className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ink)]">
                          {fmtDate(c.date, true)} · <span className="capitalize">{c.kind}</span>
                        </span>
                        <span className={cx('inline-flex h-6 items-center rounded-[8px] px-2 text-xs font-semibold', statusCls)}>
                          {c.status}
                        </span>
                      </div>
                      {c.proposed && (
                        <div className="mt-1 text-[var(--muted)]">
                          Proposed: <span className="font-mono-num font-semibold text-[var(--ink)]">{fmtH(c.proposed.hours)}</span>
                        </div>
                      )}
                      <div className="mt-1 text-[var(--ink)]">{c.reason}</div>
                      {c.admin_comment && (
                        <div className="mt-1.5 flex items-center gap-1 font-medium text-[var(--muted)]">
                          <CheckCircle2 size={12} /> Admin: {c.admin_comment}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </Page>
  )
}
