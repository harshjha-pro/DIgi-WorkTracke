import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Calendar, CalendarRange, CheckCircle2, Clock, Copy,
  ExternalLink, Info as InfoIcon, Lock, MapPin, Minus, Plus, RotateCcw, Trash2,
} from 'lucide-react'
import {
  Button, Card, Field, Info, Input, Modal, Page, Progress, Segmented, Select, Tabs, Textarea, Toggle, cx, run, toast, useStore,
} from '../../ui/kit'
import { MiniCalendar } from '../../ui/MiniCalendar'
import { currentUser, saveOwnEntry } from '../../lib/actions'
import { addDays, fmtDate, fmtDay, fmtLongDay, today } from '../../lib/dates'
import { assignedProjects, entriesOf, entriesOn, fmtH, isDateLocked, projectLabel, projectUsed, settings, sumH, templateStages } from '../../lib/logic'
import { INTERNAL_CATEGORIES, type WorkEntry } from '../../lib/types'

const CHIPS = ['UI changes', 'Client revision', 'Bug fixing', 'Research', 'Meeting', 'Testing', 'Deployment']
const HOUR_PRESETS = [0.5, 1, 2, 4, 6, 8] as const
type Mode = 'Today' | 'Yesterday' | 'Select Date' | 'Multiple Dates'
interface RowState {
  key: string
  sel: string
  stage: string
  hours: number
  minutes: number
  description: string
  deliverable: string
  deliverable_url: string
  stage_completed: boolean
}

let k = 0
const blank = (): RowState => ({ key: String(++k), sel: '', stage: '', hours: 0, minutes: 0, description: '', deliverable: '', deliverable_url: '', stage_completed: false })
const fromEntry = (e: WorkEntry): RowState => ({
  key: String(++k),
  sel: e.project_id ? `p:${e.project_id}` : `c:${e.category}`,
  stage: e.stage ?? '',
  hours: Math.floor(e.hours),
  minutes: Math.round((e.hours % 1) * 60),
  description: e.description,
  deliverable: e.deliverable,
  deliverable_url: e.deliverable_url ?? '',
  stage_completed: false,
})

export default function AddWork() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const editId = sp.get('edit')
  const editing = editId ? store.get('entries', editId) : undefined
  const t = today()

  const init = useMemo(() => {
    const d = sp.get('date') ?? editing?.date
    let rows: RowState[] = [blank()]
    if (editing) rows = [{ ...fromEntry(editing), stage_completed: editing.stage_completed }]
    else if (sp.get('copy')) {
      const e = store.get('entries', sp.get('copy'))
      if (e) rows = [fromEntry(e)]
    } else if (sp.get('copyDay')) {
      const es = entriesOn(u.id, sp.get('copyDay')!)
      if (es.length) rows = es.map(fromEntry)
    } else if (sp.get('project') && assignedProjects(u.id).some((p) => p.id === sp.get('project'))) {
      rows = [{ ...blank(), sel: `p:${sp.get('project')}` }]
    }
    const mode: Mode = !d || d === t ? 'Today' : d === addDays(t, -1) ? 'Yesterday' : 'Select Date'
    return { mode, date: d ?? t, rows }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [mode, setMode] = useState<Mode>(init.mode)
  const [date, setDate] = useState(init.date)
  const [dates, setDates] = useState<string[]>([])
  const [rows, setRows] = useState<RowState[]>(init.rows)
  const [location, setLocation] = useState(editing?.location ?? u.default_location)
  const [copyOpen, setCopyOpen] = useState(false)

  const projects = assignedProjects(u.id)
  const targetDates = mode === 'Today' ? [t] : mode === 'Yesterday' ? [addDays(t, -1)] : mode === 'Select Date' ? [date] : dates
  const lockedDates = targetDates.filter((d) => isDateLocked(d))
  const beforeJoin = targetDates.some((d) => d < u.join_date)
  const single = targetDates.length === 1 ? targetDates[0] : null
  const existing = single ? entriesOn(u.id, single).filter((e) => e.id !== editId) : []
  const rowHours = (r: RowState) => r.hours + r.minutes / 60
  const draftTotal = Math.round(rows.reduce((a, r) => a + rowHours(r), 0) * 100) / 100
  const existingTotal = sumH(existing)
  const dayTotal = Math.round((existingTotal + draftTotal) * 100) / 100
  const locs = settings().locations
  const locationChoices = [...new Set([...locs, location])]

  const barHours = single ? dayTotal : draftTotal
  const barTone =
    barHours > 10
      ? {
          color: 'var(--low-fg)',
          badgeCls: 'border border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)]',
          label: 'High daily total (>10h)',
        }
      : barHours >= 6
        ? {
            color: 'var(--emerald)',
            badgeCls: 'border border-[var(--emerald)]/25 bg-[var(--high-bg)] text-[var(--high-fg)]',
            label: barHours <= 8 ? 'Target range (6–8h)' : 'Full day logged',
          }
        : {
            color: 'var(--orange)',
            badgeCls: 'border border-[var(--orange-border)] bg-[var(--orange-bg)] text-[var(--orange-fg)]',
            label: barHours === 0 ? 'No hours entered yet' : 'Under 6h target',
          }

  const upd = (key: string, patch: Partial<RowState>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const handleReset = () => {
    if (editing) {
      setRows([{ ...fromEntry(editing), stage_completed: editing.stage_completed }])
      setLocation(editing.location)
      toast('Entry changes reset', 'warn')
    } else {
      setRows([blank()])
      setLocation(u.default_location)
      if (mode === 'Multiple Dates') setDates([])
      toast('Form cleared')
    }
  }

  const save = () => {
    if (!targetDates.length) return toast('Select at least one date.', 'err')
    const inputs = rows.filter((r) => r.sel || rowHours(r) > 0)
    if (!inputs.length) return toast('Select a project and enter time.', 'err')
    let count = 0
    const ok = run(() => {
      for (const r of inputs) {
        if (!r.sel) throw new Error('Select a project or category for every row.')
        if (rowHours(r) > 8) throw new Error('A single entry can be at most 8 hours.')
      }
      for (const d of targetDates) for (const r of inputs) {
        const isP = r.sel.startsWith('p:')
        saveOwnEntry({
          date: d,
          project_id: isP ? r.sel.slice(2) : null,
          category: isP ? null : r.sel.slice(2),
          stage: isP ? r.stage : null,
          hours: rowHours(r),
          description: r.description.trim(),
          location,
          deliverable: r.deliverable.trim(),
          deliverable_url: r.deliverable_url.trim(),
          stage_completed: isP && r.stage_completed,
        }, editId ?? undefined)
        count++
      }
    })
    if (!ok) return
    const offline = store.status.mode === 'cloud' && !store.status.online
    toast(`${editId ? 'Entry updated' : `${count} entr${count === 1 ? 'y' : 'ies'} saved`}${offline ? ' · Pending Sync' : ''}`)
    nav(single ? `/day/${single}` : '/calendar', { replace: true })
  }

  return (
    <Page
      title={editId ? 'Edit Work Entry' : 'Add Work Entry'}
      subtitle={single ? fmtLongDay(single) : 'Log project or internal time across one or more dates'}
      back
      actions={
        !editId && (
          <Button size="sm" variant="warning" icon={<Copy size={14} />} onClick={() => setCopyOpen(true)}>
            Copy Previous
          </Button>
        )
      }
    >
      <div className="w-full space-y-5">
        {/* Top Compact Horizontal Bar Card: Date Mode + Work Location */}
        <Card className="p-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
            <div className="space-y-2.5 lg:col-span-8">
              {!editId ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                      Target Date Mode
                    </span>
                    {single && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-btn)]/25 bg-[var(--medium-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--medium-fg)]">
                        <Calendar size={12} /> {fmtLongDay(single)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Segmented<Mode | 'Week View'>
                      value={mode}
                      size="sm"
                      onChange={(m) => (m === 'Week View' ? nav('/week') : setMode(m))}
                      options={[
                        'Today',
                        'Yesterday',
                        'Select Date',
                        'Multiple Dates',
                        {
                          value: 'Week View',
                          label: (
                            <span className="flex items-center gap-1.5">
                              <CalendarRange size={14} /> Week View
                            </span>
                          ),
                        },
                      ]}
                    />
                    {mode === 'Select Date' && (
                      <Input
                        type="date"
                        aria-label="Select entry date"
                        className="!h-9 w-auto min-w-[165px]"
                        value={date}
                        min={u.join_date}
                        onChange={(e) => setDate(e.target.value)}
                      />
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--orange-border)] bg-[var(--orange-bg)] px-3 py-1 text-xs font-semibold text-[var(--orange-fg)]">
                    Editing Entry
                  </span>
                  {single && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink)]">
                      <Calendar size={15} className="text-[var(--medium-fg)]" /> {fmtLongDay(single)}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-4">
              <Field
                label="Work Location"
                required
                asGroup
                hint={!u.location_editable ? 'Location locked by Admin' : undefined}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[155px] flex-1">
                    <MapPin size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                    <Select
                      aria-label="Work Location"
                      value={location}
                      disabled={!u.location_editable}
                      onChange={(e) => setLocation(e.target.value)}
                      className="!h-9 !pl-9 text-xs sm:text-sm"
                    >
                      {locationChoices.map((l) => <option key={l} value={l}>{l}</option>)}
                    </Select>
                  </div>
                  {u.location_editable && (
                    <div className="flex flex-wrap gap-1" role="group" aria-label="Quick location presets">
                      {locationChoices.map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setLocation(l)}
                          className={cx(
                            'h-9 rounded-[10px] border px-2.5 text-xs font-semibold transition',
                            location === l
                              ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                              : 'border-[var(--border-soft)] bg-[var(--tile)] text-[var(--muted)] hover:border-[var(--border-hover)] hover:text-[var(--ink)]',
                          )}
                        >
                          {l === 'Work From Home' ? 'WFH' : l}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </Field>
            </div>
          </div>

          {!editId && mode === 'Multiple Dates' && (
            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border-soft)] pt-4 md:grid-cols-12 md:items-start">
              <div className="md:col-span-6 lg:col-span-5">
                <MiniCalendar
                  selected={dates}
                  onToggle={(d) => setDates((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()))}
                  disabled={(d) => d < u.join_date || isDateLocked(d)}
                />
              </div>
              <div className="space-y-2 md:col-span-6 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                    Selected Dates ({dates.length})
                  </span>
                  {dates.length > 0 && (
                    <Button size="sm" variant="danger" onClick={() => setDates([])}>
                      Clear dates
                    </Button>
                  )}
                </div>
                {dates.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {dates.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDates((ds) => ds.filter((x) => x !== d))}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-btn)]/30 bg-[var(--medium-bg)] px-2.5 py-1 font-mono-num text-xs font-semibold text-[var(--medium-fg)] hover:opacity-85"
                        title="Click to remove date"
                      >
                        {fmtDate(d)} ×
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-[12px] border border-dashed border-[var(--border-soft)] bg-[var(--tile)]/40 p-3 text-xs text-[var(--muted)]">
                    Tap days on the calendar to log the same entry rows across multiple dates simultaneously.
                  </p>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* Main 12-Column Desktop Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 8 Columns: Entry Form Rows */}
          <div className="space-y-4 lg:col-span-8">
            {beforeJoin && (
              <Info tone="red">You can&apos;t log work before your join date ({fmtDate(u.join_date, true)}).</Info>
            )}

            {lockedDates.length > 0 ? (
              <Card className="bg-[var(--tile)]">
                <div className="flex items-start gap-3">
                  <Lock className="mt-0.5 shrink-0 text-[var(--orange-fg)]" size={20} />
                  <div className="flex-1">
                    <div className="font-semibold text-[var(--ink)]">This week is locked</div>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      Entries for {lockedDates.map((d) => fmtDay(d)).join(', ')} can no longer be edited. Ask Admin to fix it with a correction request.
                    </p>
                    <Button
                      size="sm"
                      variant="warning"
                      className="mt-3"
                      onClick={() => nav(`/correction?kind=add&date=${lockedDates[0]}`)}
                    >
                      Request Correction
                    </Button>
                  </div>
                </div>
              </Card>
            ) : (
              <>
                {projects.length === 0 && (
                  <Info tone="amber">
                    No project allocations yet — you can log internal time below. If this seems wrong,{' '}
                    <button type="button" className="font-semibold underline" onClick={() => nav('/helpdesk/new')}>
                      contact Helpdesk
                    </button>.
                  </Info>
                )}

                {rows.map((r, i) => (
                  <EntryRow
                    key={r.key}
                    index={i}
                    r={r}
                    total={rows.length}
                    projects={projects}
                    editId={editId}
                    onChange={(p) => upd(r.key, p)}
                    onRemove={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [blank()]))}
                    multiplier={targetDates.length || 1}
                  />
                ))}
              </>
            )}
          </div>

          {/* Right 4 Columns: Sticky Summary & Actions Panel */}
          <div className="lg:col-span-4">
            <div className="space-y-4 lg:sticky lg:top-6">
              <Card title="Log Summary & Actions" className="space-y-4">
                {/* Target Date & Location Snapshot */}
                <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/55 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--muted)]">Target date{targetDates.length > 1 ? 's' : ''}</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {single
                        ? fmtDate(single, true)
                        : targetDates.length > 0
                          ? `${targetDates.length} dates selected`
                          : 'None selected'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--muted)]">Work location</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                      <MapPin size={12} className="text-[var(--medium-fg)]" /> {location}
                    </span>
                  </div>
                </div>

                {/* Running Total Progress Bar */}
                <div className="space-y-2 rounded-[12px] border border-[var(--border-soft)] bg-[var(--card)] p-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                      {single ? 'Running Daily Total' : 'Hours Per Day'}
                    </span>
                    <span className="font-mono-num text-2xl font-bold text-[var(--ink)]">{fmtH(barHours)}</span>
                  </div>
                  <Progress value={Math.min(1, barHours / 8)} color={barTone.color} className="h-2.5" />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', barTone.badgeCls)}>
                      {barTone.label}
                    </span>
                    <span className="font-mono-num text-xs text-[var(--muted)]">8h benchmark</span>
                  </div>
                  <div className="space-y-1 border-t border-[var(--border-soft)] pt-2 text-xs text-[var(--muted)]">
                    {single && (
                      <div className="flex justify-between">
                        <span>Already logged on {fmtDate(single)}</span>
                        <span className="font-mono-num font-semibold text-[var(--ink)]">{fmtH(existingTotal)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>New draft ({rows.length} row{rows.length === 1 ? '' : 's'})</span>
                      <span className="font-mono-num font-semibold text-[var(--medium-fg)]">+{fmtH(draftTotal)}</span>
                    </div>
                    {!single && targetDates.length > 1 && (
                      <div className="flex justify-between">
                        <span>Combined across {targetDates.length} dates</span>
                        <span className="font-mono-num font-semibold text-[var(--ink)]">{fmtH(draftTotal * targetDates.length)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Semantic Action Stack */}
                <div className="space-y-2.5">
                  {!editId && (
                    <Button
                      variant="warning"
                      block
                      icon={<Plus size={16} />}
                      disabled={lockedDates.length > 0}
                      onClick={() => setRows((rs) => [...rs, blank()])}
                    >
                      Add Another Project
                    </Button>
                  )}
                  <Button
                    variant="success"
                    size="lg"
                    block
                    icon={<CheckCircle2 size={17} />}
                    onClick={save}
                    disabled={beforeJoin || lockedDates.length > 0}
                  >
                    {editId ? 'Save Changes' : 'Save Entry'}
                  </Button>
                  <Button variant="danger" size="sm" block icon={<RotateCcw size={14} />} onClick={handleReset}>
                    Reset
                  </Button>
                </div>
              </Card>

              {/* Target Day's Existing Entries Preview */}
              {single && (
                <Card
                  title={
                    <div className="flex items-center gap-2">
                      <Clock size={15} className="text-[var(--medium-fg)]" />
                      <span>Existing on {fmtDate(single)}</span>
                    </div>
                  }
                  action={
                    <Button size="sm" variant="outline" onClick={() => nav(`/day/${single}`)}>
                      Day Detail
                    </Button>
                  }
                >
                  {existing.length === 0 ? (
                    <p className="text-xs text-[var(--muted)]">No other entries logged on this date yet.</p>
                  ) : (
                    <div className="divide-y divide-[var(--border-soft)]">
                      {existing.map((e) => (
                        <div key={e.id} className="flex items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cx(
                                  'h-2 w-2 shrink-0 rounded-full',
                                  e.project_id ? 'bg-[var(--brand-btn)]' : 'bg-[var(--orange)]',
                                )}
                              />
                              <span className="truncate font-semibold text-[var(--ink)]">{projectLabel(e)}</span>
                            </div>
                            <div className="truncate pl-3.5 text-xs text-[var(--muted)]">
                              {e.stage ?? 'Internal'}
                              {e.deliverable ? ` · ${e.deliverable}` : ''}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-md border border-[var(--border-soft)] bg-[var(--tile)] px-2 py-0.5 font-mono-num font-bold text-[var(--ink)]">
                            {fmtH(e.hours)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>

      <CopyPicker
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        onEntry={(e) => {
          setRows([fromEntry(e)])
          setCopyOpen(false)
          toast('Entry copied — adjust and save')
        }}
        onDay={(d) => {
          setRows(entriesOn(u.id, d).map(fromEntry))
          setCopyOpen(false)
          toast(`Copied ${fmtDate(d)} — adjust and save`)
        }}
      />
    </Page>
  )
}

function EntryRow({
  r, index, total, projects, editId, onChange, onRemove, multiplier,
}: {
  r: RowState
  index: number
  total: number
  projects: ReturnType<typeof assignedProjects>
  editId: string | null
  onChange: (p: Partial<RowState>) => void
  onRemove: () => void
  multiplier: number
}) {
  const store = useStore()
  const isP = r.sel.startsWith('p:')
  const project = isP ? store.get('projects', r.sel.slice(2)) : undefined
  const stages = templateStages(project)
  const hrs = r.hours + r.minutes / 60
  const editing = editId ? store.get('entries', editId) : undefined
  const used = project ? projectUsed(project.id) - (editing?.project_id === project.id ? editing.hours : 0) : 0
  const after = used + hrs * multiplier
  const over = project ? after - project.allocated_hours : 0
  const desc = r.description

  const applyPreset = (preset: number) => {
    const h = Math.floor(preset)
    const m = Math.round((preset - h) * 60)
    onChange({ hours: h, minutes: m })
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 items-center rounded-full bg-[var(--medium-bg)] px-2.5 text-xs font-bold text-[var(--medium-fg)]">
            Entry {index + 1}
          </span>
          <span className="font-mono-num text-sm font-bold text-[var(--ink)]">{fmtH(hrs)}</span>
          {hrs > 8 && (
            <span className="rounded-full bg-[var(--low-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--low-fg)]">
              Max 8h per entry
            </span>
          )}
        </div>
        {total > 1 ? (
          <Button type="button" size="sm" variant="danger" icon={<Trash2 size={13} />} onClick={onRemove}>
            Remove
          </Button>
        ) : (
          !editId && (r.sel || hrs > 0) && (
            <Button type="button" size="sm" variant="outline" onClick={onRemove}>
              Clear row
            </Button>
          )
        )}
      </div>

      {/* Subgrid 1: Project/Category + Stage */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <Field label="Project or Internal Category" required className={isP ? 'md:col-span-7' : 'md:col-span-12'}>
          <Select
            value={r.sel}
            onChange={(e) => {
              const val = e.target.value
              const nextProj = val.startsWith('p:') ? store.get('projects', val.slice(2)) : undefined
              onChange({ sel: val, stage: nextProj ? (templateStages(nextProj)[0]?.name ?? '') : '' })
            }}
          >
            <option value="">Select project or category</option>
            {projects.length > 0 && (
              <optgroup label="Your projects">
                {projects.map((p) => (
                  <option key={p.id} value={`p:${p.id}`}>{p.code} — {p.name}</option>
                ))}
              </optgroup>
            )}
            {editing?.project_id && !projects.some((p) => p.id === editing.project_id) && (
              <option value={`p:${editing.project_id}`}>{projectLabel(editing)}</option>
            )}
            <optgroup label="Internal / non-project">
              {INTERNAL_CATEGORIES.map((c) => <option key={c} value={`c:${c}`}>{c}</option>)}
            </optgroup>
          </Select>
        </Field>

        {isP && (
          <Field label="Stage" required className="md:col-span-5">
            <Select value={r.stage} onChange={(e) => onChange({ stage: e.target.value })}>
              <option value="">Select stage</option>
              {stages.map((s) => <option key={s.name}>{s.name}</option>)}
              {r.stage && !stages.some((s) => s.name === r.stage) && <option>{r.stage}</option>}
            </Select>
          </Field>
        )}
      </div>

      {project && (
        <div className="grid grid-cols-3 gap-2 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/70 p-2.5 text-center text-xs">
          <div>
            <div className="text-[var(--muted)]">Allocated</div>
            <b className="font-mono-num text-sm text-[var(--ink)]">{fmtH(project.allocated_hours)}</b>
          </div>
          <div>
            <div className="text-[var(--muted)]">Used</div>
            <b className="font-mono-num text-sm text-[var(--ink)]">{fmtH(Math.round(used * 100) / 100)}</b>
          </div>
          <div>
            <div className="text-[var(--muted)]">Remaining</div>
            <b className={cx('font-mono-num text-sm', used >= project.allocated_hours ? 'text-[var(--low-fg)]' : 'text-[var(--high-fg)]')}>
              {fmtH(Math.max(0, Math.round((project.allocated_hours - used) * 100) / 100))}
            </b>
          </div>
        </div>
      )}

      {project && over > 0 && hrs > 0 && (
        <Info tone="amber" icon={<AlertTriangle size={15} className="mt-0.5 shrink-0" />}>
          Allocation exceeded by <b className="font-mono-num">{fmtH(Math.round(over * 100) / 100)}</b>. You can still save — genuine work can exceed the estimate.
        </Info>
      )}

      {/* Subgrid 2: Quick Hours Presets + Stepper + Minutes */}
      <div className="space-y-3 rounded-[14px] border border-[var(--border-soft)] bg-[var(--tile)]/55 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--ink)]">Quick Hours Presets</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick hours presets">
            {HOUR_PRESETS.map((preset) => {
              const active = hrs === preset
              const presetTone =
                preset >= 6
                  ? 'border-[var(--emerald)]/40 bg-[var(--high-bg)] text-[var(--high-fg)] hover:border-[var(--emerald)]'
                  : preset === 4
                    ? 'border-[var(--orange-border)] bg-[var(--orange-bg)] text-[var(--orange-fg)] hover:border-[var(--orange)]'
                    : 'border-[var(--brand-btn)]/30 bg-[var(--medium-bg)] text-[var(--medium-fg)] hover:border-[var(--brand-btn)]'
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={cx(
                    'h-8 rounded-full border px-3 font-mono-num text-xs font-semibold transition active:scale-[0.97]',
                    active
                      ? 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] shadow-xs'
                      : presetTone,
                  )}
                >
                  {preset}h
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <Field label="Hours" required className="sm:col-span-5" asGroup>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease hours"
                onClick={() => onChange({ hours: Math.max(0, r.hours - 1) })}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
              >
                <Minus size={16} />
              </button>
              <div className="flex h-10 flex-1 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] font-mono-num text-base font-bold text-[var(--ink)]">
                {r.hours}h
              </div>
              <button
                type="button"
                aria-label="Increase hours"
                onClick={() => onChange({ hours: Math.min(8, r.hours + 1), minutes: r.hours + 1 >= 8 ? 0 : r.minutes })}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
              >
                <Plus size={16} />
              </button>
            </div>
          </Field>

          <Field label="Minutes" required className="sm:col-span-7" asGroup>
            <div className="grid grid-cols-4 gap-2">
              {[0, 15, 30, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={r.hours >= 8 && m > 0}
                  onClick={() => onChange({ minutes: m })}
                  className={cx(
                    'h-10 rounded-[10px] border font-mono-num text-sm font-semibold transition disabled:opacity-40',
                    r.minutes === m
                      ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                      : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)]',
                  )}
                >
                  {m}m
                </button>
              ))}
            </div>
          </Field>
        </div>
      </div>

      {/* Subgrid 3: Description + Chips & Deliverable + Proof URL */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Description (Optional)" asGroup hint={`${desc.length}/150 · What did you work on?`}>
          <Textarea
            rows={3}
            maxLength={150}
            aria-label="Description"
            placeholder="Brief description of your work..."
            value={desc}
            onChange={(e) => onChange({ description: e.target.value })}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CHIPS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => onChange({ description: (desc ? (desc.includes(c) ? desc : `${desc}, ${c}`) : c).slice(0, 150) })}
                className="rounded-lg border border-[var(--brand-btn)]/25 bg-[var(--medium-bg)] px-2.5 py-1 text-xs font-medium text-[var(--medium-fg)] transition hover:border-[var(--brand-btn)]"
              >
                + {c}
              </button>
            ))}
          </div>
        </Field>

        <div className="space-y-3">
          <Field label="Deliverable / Output (Optional)" hint="e.g. “Fixed 7 bugs”, “Deployed version 2.1”">
            <Input
              maxLength={150}
              placeholder="What did you deliver?"
              value={r.deliverable}
              onChange={(e) => onChange({ deliverable: e.target.value })}
            />
          </Field>
          <Field label="Proof URL (Optional)" hint="Link to Figma, GitHub PR, Loom, or staging build">
            <div className="relative">
              <ExternalLink size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                type="url"
                maxLength={300}
                placeholder="https://..."
                className="!pl-9"
                value={r.deliverable_url}
                onChange={(e) => onChange({ deliverable_url: e.target.value })}
              />
            </div>
          </Field>
        </div>
      </div>

      {isP && r.stage && (
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--emerald)]/25 bg-[var(--high-bg)]/45 px-3.5 py-2.5">
          <span className="text-sm text-[var(--ink)]">
            <b>Mark “{r.stage}” stage complete</b>
            <span className="block text-xs text-[var(--muted)]">Counts toward “Stages Completed”</span>
          </span>
          <Toggle checked={r.stage_completed} onChange={(v) => onChange({ stage_completed: v })} />
        </div>
      )}
    </Card>
  )
}

function CopyPicker({ open, onClose, onEntry, onDay }: { open: boolean; onClose: () => void; onEntry: (e: WorkEntry) => void; onDay: (d: string) => void }) {
  const u = currentUser()!
  const nav = useNavigate()
  const [tab, setTab] = useState<'entry' | 'day' | 'week'>('entry')
  const recent = entriesOf(u.id, addDays(today(), -21)).sort((a, b) => b.date.localeCompare(a.date))
  const days = [...new Set(recent.map((e) => e.date))]
  return (
    <Modal open={open} onClose={onClose} title="Copy previous work">
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'entry', label: 'Copy Entry' }, { value: 'day', label: 'Copy Day' }, { value: 'week', label: 'Copy Week' }]} />
      {tab === 'entry' && (recent.length ? (
        <div className="divide-y divide-[var(--border-soft)]">
          {recent.slice(0, 30).map((e) => (
            <button
              type="button"
              key={e.id}
              onClick={() => onEntry(e)}
              className="flex w-full items-center justify-between px-2 py-2.5 text-left text-sm transition hover:bg-[var(--tile)]"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-[var(--ink)]">{projectLabel(e)}</span>
                <span className="text-xs text-[var(--muted)]">{fmtDay(e.date)} · {e.stage ?? 'Internal'}</span>
              </span>
              <b className="font-mono-num text-[var(--ink)]">{fmtH(e.hours)}</b>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--muted)]">No recent entries to copy.</p>
      ))}
      {tab === 'day' && (days.length ? (
        <div className="divide-y divide-[var(--border-soft)]">
          {days.map((d) => {
            const es = recent.filter((e) => e.date === d)
            return (
              <button
                type="button"
                key={d}
                onClick={() => onDay(d)}
                className="flex w-full items-center justify-between px-2 py-2.5 text-left text-sm transition hover:bg-[var(--tile)]"
              >
                <span>
                  <span className="block font-medium text-[var(--ink)]">{fmtDay(d)}</span>
                  <span className="text-xs text-[var(--muted)]">{es.length} entr{es.length === 1 ? 'y' : 'ies'}</span>
                </span>
                <b className="font-mono-num text-[var(--ink)]">{fmtH(sumH(es))}</b>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="text-sm text-[var(--muted)]">No recent days to copy.</p>
      ))}
      {tab === 'week' && (
        <div className="space-y-3 text-sm">
          <Info icon={<InfoIcon size={15} className="mt-0.5 shrink-0" />}>
            Copy Week pulls a previous week into the Week View grid so you can adjust it cell by cell.
          </Info>
          <Button variant="primary" block onClick={() => nav('/week?copy=1')}>Open Week View to copy</Button>
        </div>
      )}
    </Modal>
  )
}
