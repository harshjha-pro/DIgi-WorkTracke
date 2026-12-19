import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Search, Archive as ArchiveIcon, Layers, AlertTriangle, CheckCircle2, BarChart3, GanttChart, Edit3 } from 'lucide-react'
import { Avatar, Button, Card, Confirm, Empty, Field, Info, Input, Page, Progress, Select, Tabs, Textarea, cx, run, usePaged, useStore } from '../../ui/kit'
import { TaskBoard } from '../../ui/TaskBoard'
import { archiveProject, saveProject, setAssignments } from '../../lib/actions'
import { fmtH, healthOf, HEALTH_COLORS, projectUsed, tasksForProject, templateStages } from '../../lib/logic'

type ProjectFilter = 'all' | 'active' | 'at_risk' | 'over_budget' | 'archived'

export function ProjectsList() {
  const store = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<ProjectFilter>('active')
  const [arch, setArch] = useState<string | null>(null)

  const allProjects = store.all('projects')
  const withHealth = allProjects.map((p) => {
    const used = projectUsed(p.id)
    const health = healthOf(p, used)
    return { p, used, health }
  })

  const rows = withHealth
    .filter(({ p, health }) => {
      if (status === 'active') return p.status === 'active'
      if (status === 'at_risk') return p.status === 'active' && health === 'At Risk'
      if (status === 'over_budget') return p.status === 'active' && health === 'Over Budget'
      if (status === 'archived') return p.status === 'archived'
      return true
    })
    .filter(({ p }) => `${p.code} ${p.name} ${p.client_name ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.p.code.localeCompare(b.p.code))

  const { slice, pager } = usePaged(rows, 10)

  const counts = {
    all: withHealth.length,
    active: withHealth.filter((x) => x.p.status === 'active').length,
    on_track: withHealth.filter((x) => x.p.status === 'active' && x.health === 'On Track').length,
    at_risk: withHealth.filter((x) => x.p.status === 'active' && x.health === 'At Risk').length,
    over_budget: withHealth.filter((x) => x.p.status === 'active' && x.health === 'Over Budget').length,
    archived: withHealth.filter((x) => x.p.status === 'archived').length,
  }

  const filterPillCls = (f: ProjectFilter, active: boolean) => {
    if (!active) return 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]'
    if (f === 'active') return 'border-[var(--emerald)]/40 bg-[var(--high-bg)] text-[var(--high-fg)] font-semibold'
    if (f === 'at_risk') return 'border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))] font-semibold'
    if (f === 'over_budget') return 'border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)] font-semibold'
    if (f === 'archived') return 'border-[var(--border-hover)] bg-[var(--tile)] text-[var(--ink)] font-semibold'
    return 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] font-semibold'
  }

  const healthBadgeCls = (h: ReturnType<typeof healthOf>) => {
    if (h === 'On Track') return 'bg-[var(--high-bg)] text-[var(--high-fg)]'
    if (h === 'At Risk') return 'border border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))]'
    if (h === 'Over Budget') return 'border border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)]'
    return 'bg-[var(--medium-bg)] text-[var(--medium-fg)]'
  }

  return (
    <Page
      title="Projects"
      subtitle="Track budget health, stage timelines, and deliverables across all projects"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" icon={<Layers size={14} />} onClick={() => nav('/admin/templates')}>
            Stage Templates
          </Button>
          <Button type="button" size="sm" variant="outline" icon={<ArchiveIcon size={14} />} onClick={() => nav('/admin/archive')}>
            Archive &amp; Reports
          </Button>
          <Button type="button" size="sm" variant="primary" icon={<Plus size={15} />} onClick={() => nav('/admin/projects/new')}>
            Create Project
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Portfolio Health Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Active Projects</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--ink)]">{counts.active}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">On Track</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--high-fg)]">{counts.on_track}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">At Risk (100–110%)</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--orange-fg,var(--warn-fg))]">{counts.at_risk}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Over Budget (110%+)</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--low-fg)]">{counts.over_budget}</div>
          </div>
        </div>

        {/* Filter Chips & Search */}
        <Card className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter projects by status or health">
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'at_risk', label: 'At Risk' },
                { value: 'over_budget', label: 'Over Budget' },
                { value: 'archived', label: 'Archived' },
              ] as const
            ).map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={status === f.value}
                onClick={() => setStatus(f.value)}
                className={cx('inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-xs transition', filterPillCls(f.value, status === f.value))}
              >
                <span>{f.label}</span>
                <span className="font-mono-num opacity-80">({counts[f.value]})</span>
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <Input
              aria-label="Search projects"
              className="pl-9"
              placeholder="Search code, name, client..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </Card>

        {/* 2-Column Project Grid */}
        {slice.length === 0 ? (
          <Card>
            <Empty title="No projects found" text="Try another health/status filter or clear your search." />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {slice.map(({ p, used, health }) => {
              const remaining = used > p.allocated_hours ? `-${fmtH(+(used - p.allocated_hours).toFixed(2))}` : fmtH(+(p.allocated_hours - used).toFixed(2))
              return (
                <Card key={p.id} className="flex flex-col justify-between gap-3 transition hover:border-[var(--border-hover)]">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => nav(`/admin/projects/${p.id}`)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-[var(--medium-fg)]">{p.code}</span>
                          {p.client_name && <span className="text-xs text-[var(--muted)]">· {p.client_name}</span>}
                        </div>
                        <h3 className="mt-0.5 truncate text-[15px] font-semibold text-[var(--ink)]">{p.name}</h3>
                      </button>
                      <span className={cx('inline-flex h-7 shrink-0 items-center rounded-[10px] px-2.5 text-xs font-semibold', healthBadgeCls(health))}>
                        {health}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-[10px] bg-[var(--tile)] px-3 py-2 text-xs">
                      <div>
                        <span className="text-[var(--muted)]">Allocated </span>
                        <b className="font-mono-num block text-[var(--ink)]">{fmtH(p.allocated_hours)}</b>
                      </div>
                      <div>
                        <span className="text-[var(--muted)]">Used </span>
                        <b className="font-mono-num block text-[var(--ink)]">{fmtH(used)}</b>
                      </div>
                      <div className="text-right">
                        <span className="text-[var(--muted)]">Remaining </span>
                        <b className={cx('font-mono-num block', used > p.allocated_hours ? 'text-[var(--low-fg)]' : 'text-[var(--ink)]')}>
                          {remaining}
                        </b>
                      </div>
                    </div>
                    <Progress className="mt-2" value={p.allocated_hours > 0 ? used / p.allocated_hours : 0} color={HEALTH_COLORS[health]} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button type="button" size="sm" variant="outline" icon={<Edit3 size={13} />} onClick={() => nav(`/admin/projects/${p.id}`)}>
                        {p.status === 'archived' ? 'View' : 'Edit'}
                      </Button>
                      <Button type="button" size="sm" variant="secondary" icon={<BarChart3 size={13} />} onClick={() => nav(`/admin/analytics/projects?p=${p.id}`)}>
                        Analytics
                      </Button>
                      <Button type="button" size="sm" variant="secondary" icon={<GanttChart size={13} />} onClick={() => nav(`/admin/gantt/${p.id}`)}>
                        Gantt
                      </Button>
                    </div>
                    {p.status === 'active' && (
                      <Button type="button" size="sm" variant="danger" icon={<ArchiveIcon size={13} />} onClick={() => setArch(p.id)}>
                        Archive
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
        open={!!arch}
        title="Archive project?"
        danger
        confirmLabel="Archive"
        onClose={() => setArch(null)}
        text="The project is removed from employee dropdowns and a final report is generated automatically. Logged data stays intact."
        onConfirm={() => {
          run(() => archiveProject(arch!), 'Project archived — report generated')
          setArch(null)
        }}
      />
    </Page>
  )
}

export function ProjectForm() {
  const store = useStore()
  const { id = 'new' } = useParams()
  const nav = useNavigate()
  const isNew = id === 'new'
  const p = isNew ? undefined : store.get('projects', id)
  const templates = store.all('templates')
  const defTpl = templates.find((t) => t.is_default)?.id ?? templates[0]?.id ?? ''
  const [name, setName] = useState(p?.name ?? '')
  const [clientName, setClientName] = useState(p?.client_name ?? '')
  const [billable, setBillable] = useState(p?.billable ?? true)
  const [description, setDescription] = useState(p?.description ?? '')
  const [type, setType] = useState(p?.project_type ?? 'Development')
  const [alloc, setAlloc] = useState(p ? String(p.allocated_hours) : '')
  const [start, setStart] = useState(p?.start_date ?? '')
  const [end, setEnd] = useState(p?.end_date ?? '')
  const [tpl, setTpl] = useState(p?.template_id ?? defTpl)
  const [stageDays, setStageDays] = useState<Record<string, number>>(p?.stage_days ?? {})
  const [emps, setEmps] = useState<string[]>(p ? store.all('assignments').filter((a) => a.project_id === p.id).map((a) => a.employee_id) : [])
  const [arch, setArch] = useState(false)
  const [tab, setTab] = useState<'overview' | 'tasks'>('overview')
  if (!isNew && !p) {
    return (
      <Page title="Project" back>
        <Empty title="Project not found" />
      </Page>
    )
  }
  const readOnly = p?.status === 'archived'
  const tplStages = templates.find((t) => t.id === tpl)?.stages ?? []
  const active = store.all('employees').filter((e) => e.role === 'employee' && e.status === 'active')

  const save = () => {
    let newId = ''
    const ok = run(
      () => {
        const row = saveProject({
          id: p?.id,
          name,
          client_name: clientName,
          billable,
          description,
          project_type: type,
          allocated_hours: Number(alloc),
          start_date: start || null,
          end_date: end || null,
          template_id: tpl,
          stage_days: stageDays,
        })
        setAssignments(row.id, emps)
        newId = row.id
      },
      isNew ? 'Project created' : 'Project saved',
    )
    if (ok) nav(isNew ? `/admin/projects/${newId}` : '/admin/projects', { replace: true })
  }

  return (
    <Page
      title={isNew ? 'Create Project' : readOnly ? p!.name : `Edit Project · ${p!.code}`}
      subtitle={isNew ? 'Set budget allocation, stage template durations, and team assignments' : p?.name}
      back="/admin/projects"
    >
      {!isNew && p && (
        <div className="mb-4">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'overview', label: 'Overview & Team' },
              { value: 'tasks', label: `Tasks Board (${tasksForProject(p.id).length})` },
            ]}
          />
        </div>
      )}

      {!isNew && p && tab === 'tasks' ? (
        <TaskBoard project={p} readOnly={readOnly} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left 7 cols: Project Details */}
            <div className="space-y-4 lg:col-span-7">
              {readOnly && (
                <Info>
                  This project is archived.{' '}
                  <button type="button" className="font-semibold underline" onClick={() => nav('/admin/archive')}>
                    Open its report
                  </button>
                  .
                </Info>
              )}

              <Card title="Project Details" className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Project Name" required>
                    <Input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} disabled={readOnly} />
                  </Field>
                  <Field label="Client / Account">
                    <Input maxLength={80} value={clientName} onChange={(e) => setClientName(e.target.value)} disabled={readOnly} placeholder="e.g. Brookstone Retail" />
                  </Field>
                  <Field label="Allocated Hours" required hint="Drives the 70 / 85 / 100 / 110% thresholds">
                    <Input className="font-mono-num" type="number" min={1} value={alloc} onChange={(e) => setAlloc(e.target.value)} disabled={readOnly} />
                  </Field>
                  <Field label="Billing Mode">
                    <Select value={billable ? 'billable' : 'internal'} onChange={(e) => setBillable(e.target.value === 'billable')} disabled={readOnly}>
                      <option value="billable">Billable Client Project</option>
                      <option value="internal">Internal / Non-billable</option>
                    </Select>
                  </Field>
                  <Field label="Project ID" hint="Auto-generated">
                    <Input className="font-mono-num" value={p?.code ?? 'Assigned on save'} disabled />
                  </Field>
                  <Field label="Project Type">
                    <Select value={type} onChange={(e) => setType(e.target.value)} disabled={readOnly}>
                      {['Development', 'SEO', 'App Development', 'Design', 'Marketing', 'Other'].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Start Date" hint="Required for Gantt visibility">
                    <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} disabled={readOnly} />
                  </Field>
                  <Field label="End Date" hint="Required for Gantt visibility">
                    <Input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} disabled={readOnly} />
                  </Field>
                  <Field label="Description" className="md:col-span-2">
                    <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} disabled={readOnly} />
                  </Field>
                </div>

                {(!start || !end) && !readOnly && (
                  <Info tone="amber" icon={<AlertTriangle size={15} className="mt-0.5 shrink-0" />}>
                    Without both planned dates the project won&apos;t appear on the Gantt chart. Work logging is unaffected.
                  </Info>
                )}

                {!readOnly && (
                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-soft)] pt-4">
                    <Button type="button" variant="outline" onClick={() => nav('/admin/projects')}>
                      Cancel
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isNew && (
                        <Button type="button" variant="danger" icon={<ArchiveIcon size={14} />} onClick={() => setArch(true)}>
                          Archive
                        </Button>
                      )}
                      <Button type="button" variant="success" size="lg" icon={<CheckCircle2 size={16} />} onClick={save}>
                        Save Project
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Right 5 cols: Template Stage Durations & Team Assignment */}
            <div className="space-y-4 lg:col-span-5">
              <Card
                title="Stage Template & Planned Durations"
                action={
                  <Button type="button" size="sm" variant="outline" onClick={() => nav('/admin/templates')}>
                    Manage Templates
                  </Button>
                }
                className="space-y-3"
              >
                <Select
                  aria-label="Stage Template"
                  value={tpl}
                  onChange={(e) => {
                    setTpl(e.target.value)
                    setStageDays({})
                  }}
                  disabled={readOnly}
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
                <div className="space-y-2">
                  {tplStages.map((s, i) => (
                    <div key={s.name} className="flex items-center gap-3 rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] px-3 py-2 text-sm">
                      <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--medium-bg)] text-xs font-bold text-[var(--medium-fg)]">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-[var(--ink)]">{s.name}</span>
                      <Input
                        aria-label={`Planned days for ${s.name}`}
                        type="number"
                        min={0}
                        className="font-mono-num !h-9 w-20"
                        placeholder={s.days != null ? String(s.days) : '—'}
                        disabled={readOnly}
                        value={stageDays[s.name] ?? ''}
                        onChange={(e) =>
                          setStageDays((d) => {
                            const n = { ...d }
                            if (e.target.value === '') delete n[s.name]
                            else n[s.name] = Number(e.target.value)
                            return n
                          })
                        }
                      />
                      <span className="w-8 text-xs text-[var(--muted)]">days</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[var(--muted)]">
                  Leave blank to use the template&apos;s default duration. Changes to the template apply going forward.
                </p>
                {p && templateStages(p).length === 0 && <Info tone="red">The selected template has no stages.</Info>}
              </Card>

              <Card title={`Assigned Employees (${emps.length})`}>
                <div className="scroll-thin grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {active.map((e) => {
                    const checked = emps.includes(e.id)
                    return (
                      <label
                        key={e.id}
                        className={cx(
                          'flex cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2 text-sm transition',
                          checked
                            ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--ink)]'
                            : 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                          readOnly && 'cursor-not-allowed opacity-70',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--brand-btn)]"
                          disabled={readOnly}
                          checked={checked}
                          onChange={() => setEmps((x) => (x.includes(e.id) ? x.filter((y) => y !== e.id) : [...x, e.id]))}
                        />
                        <Avatar name={e.name} size={24} />
                        <span className="truncate text-xs font-medium">{e.name}</span>
                      </label>
                    )
                  })}
                </div>
              </Card>
            </div>
          </div>

          <Confirm
            open={arch}
            title="Archive project?"
            danger
            confirmLabel="Archive"
            onClose={() => setArch(false)}
            text="It will be removed from employee dropdowns and a final project report will be generated."
            onConfirm={() => {
              run(() => archiveProject(p!.id), 'Project archived — report generated')
              setArch(false)
              nav('/admin/archive')
            }}
          />
        </>
      )}
    </Page>
  )
}
