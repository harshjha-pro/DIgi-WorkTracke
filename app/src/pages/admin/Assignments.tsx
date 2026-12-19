import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, FolderKanban, Plus, Search, Trash2, Users, X } from 'lucide-react'
import { Avatar, Button, Card, Empty, Input, Page, Select, Tabs, cx, run, useStore } from '../../ui/kit'
import { setAssignments } from '../../lib/actions'
import { entriesOf, fmtH, sumH } from '../../lib/logic'

export default function Assignments() {
  const store = useStore()
  const [sp] = useSearchParams()
  const [tab, setTab] = useState<'project' | 'employee'>(sp.get('emp') ? 'employee' : 'project')
  const projects = store.all('projects').filter((p) => p.status === 'active').sort((a, b) => a.code.localeCompare(b.code))
  const emps = store.all('employees').filter((e) => e.role === 'employee' && e.status === 'active').sort((a, b) => a.name.localeCompare(b.name))
  const [pid, setPid] = useState(projects[0]?.id ?? '')
  const [eid, setEid] = useState(sp.get('emp') ?? emps[0]?.id ?? '')
  const current = (p: string) => store.all('assignments').filter((a) => a.project_id === p).map((a) => a.employee_id)
  const [draft, setDraft] = useState<string[]>(current(pid))
  const [q, setQ] = useState('')
  const [eq, setEq] = useState('')
  useEffect(() => setDraft(current(pid)), [pid]) // eslint-disable-line react-hooks/exhaustive-deps

  const empProjects = (e: string) => store.all('assignments').filter((a) => a.employee_id === e).map((a) => a.project_id)
  const [eDraft, setEDraft] = useState<string[]>(empProjects(eid))
  useEffect(() => setEDraft(empProjects(eid)), [eid]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveByProject = () => run(() => setAssignments(pid, draft), 'Assignments saved')
  const saveByEmployee = () =>
    run(() => {
      for (const p of projects) {
        const cur = current(p.id)
        const want = eDraft.includes(p.id)
        if (want && !cur.includes(eid)) setAssignments(p.id, [...cur, eid])
        if (!want && cur.includes(eid)) setAssignments(p.id, cur.filter((x) => x !== eid))
      }
    }, 'Assignments saved')

  const unassigned = emps.filter((e) => !draft.includes(e.id) && e.name.toLowerCase().includes(q.toLowerCase()))
  const p = store.get('projects', pid)
  const selectedEmp = store.get('employees', eid)
  const filteredEmps = emps.filter((e) => `${e.name} ${e.code}`.toLowerCase().includes(eq.toLowerCase()))

  return (
    <Page title="Assignments" subtitle="Assign employees to projects — only assigned projects appear in their dropdown">
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'project', label: 'By project' },
          { value: 'employee', label: 'By employee' },
        ]}
      />

      {tab === 'project' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 4 cols: Project Picker */}
          <Card title={`Active Projects (${projects.length})`} className="lg:col-span-4">
            {projects.length === 0 ? (
              <Empty title="No active projects" />
            ) : (
              <div className="scroll-thin max-h-[540px] space-y-1.5 overflow-y-auto pr-1">
                {projects.map((x) => {
                  const count = current(x.id).length
                  const active = pid === x.id
                  return (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => setPid(x.id)}
                      className={cx(
                        'flex w-full items-center gap-2.5 rounded-[12px] border px-3 py-2.5 text-left transition',
                        active
                          ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                          : 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                      )}
                    >
                      <FolderKanban size={16} className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="font-mono-num block text-xs font-bold">{x.code}</span>
                        <span className="block truncate text-xs text-[var(--muted)]">{x.name}</span>
                      </span>
                      <span className="font-mono-num shrink-0 rounded-[8px] bg-[var(--card)] px-2 py-0.5 text-xs font-semibold text-[var(--ink)]">
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Right 8 cols: Assigned + Available Split */}
          <div className="space-y-4 lg:col-span-8">
            {p ? (
              <>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono-num text-xs font-semibold text-[var(--medium-fg)]">{p.code}</div>
                    <h2 className="truncate text-lg font-semibold text-[var(--ink)]">{p.name}</h2>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <div className="rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] px-3 py-1.5">
                      <span className="text-[var(--muted)]">Allocated:</span>{' '}
                      <b className="font-mono-num text-[var(--ink)]">{fmtH(p.allocated_hours)}</b>
                    </div>
                    <div className="rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] px-3 py-1.5">
                      <span className="text-[var(--muted)]">Assigned:</span>{' '}
                      <b className="font-mono-num text-[var(--high-fg)]">{draft.length}</b>
                    </div>
                  </div>
                </Card>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <Card
                    title={`Assigned Employees (${draft.length})`}
                    action={
                      draft.length > 0 && (
                        <Button type="button" size="sm" variant="danger" icon={<Trash2 size={14} />} onClick={() => setDraft([])}>
                          Clear All
                        </Button>
                      )
                    }
                  >
                    {draft.length === 0 ? (
                      <p className="py-4 text-sm text-[var(--muted)]">Nobody assigned yet.</p>
                    ) : (
                      <div className="scroll-thin max-h-96 space-y-2 overflow-y-auto pr-1">
                        {draft.map((id) => {
                          const e = store.get('employees', id)
                          const logged = sumH(entriesOf(id).filter((x) => x.project_id === pid))
                          return (
                            <div
                              key={id}
                              className="flex items-center gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] px-3 py-2.5"
                            >
                              <Avatar name={e?.name ?? '?'} size={32} />
                              <span className="min-w-0 flex-1 text-sm">
                                <span className="block truncate font-semibold text-[var(--ink)]">{e?.name}</span>
                                <span className="block text-xs text-[var(--muted)]">
                                  {logged ? `${fmtH(logged)} logged — history is kept if unassigned` : 'No hours logged'}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setDraft((d) => d.filter((x) => x !== id))}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--muted)] transition hover:border-[var(--low-border)] hover:bg-[var(--low-bg)] hover:text-[var(--low-fg)]"
                                aria-label={`Unassign ${e?.name ?? 'employee'}`}
                              >
                                <X size={15} />
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </Card>

                  <Card title={`Add Employees (${unassigned.length})`}>
                    <div className="relative mb-3">
                      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                      <Input
                        aria-label="Search employees to assign"
                        className="pl-9"
                        placeholder="Search employees..."
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                      />
                    </div>
                    {unassigned.length === 0 ? (
                      <p className="py-4 text-sm text-[var(--muted)]">Everyone is assigned or matches no results.</p>
                    ) : (
                      <div className="scroll-thin max-h-80 space-y-2 overflow-y-auto pr-1">
                        {unassigned.map((e) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => setDraft((d) => [...d, e.id])}
                            className="flex w-full items-center gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--panel)] px-3 py-2 text-left transition hover:border-[var(--brand-btn)]/40 hover:bg-[var(--tile)]"
                          >
                            <Avatar name={e.name} size={30} />
                            <span className="min-w-0 flex-1 text-sm font-medium text-[var(--ink)]">{e.name}</span>
                            <span className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[var(--medium-bg)] px-2 text-xs font-semibold text-[var(--medium-fg)]">
                              <Plus size={13} /> Add
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>

                <Card className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <Button type="button" variant="outline" onClick={() => setDraft(current(pid))}>
                    Reset Changes
                  </Button>
                  <Button type="button" variant="success" size="lg" icon={<CheckCircle2 size={16} />} onClick={saveByProject}>
                    Save Assignments
                  </Button>
                </Card>
              </>
            ) : (
              <Card>
                <Empty title="No active projects" />
              </Card>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 4 cols: Employee Picker */}
          <Card
            title={
              <span className="flex items-center gap-2">
                <Users size={17} className="text-[var(--brand-btn)]" />
                <span>Select Employee ({emps.length})</span>
              </span>
            }
            className="space-y-3 lg:col-span-4"
          >
            <Select aria-label="Select employee" value={eid} onChange={(e) => setEid(e.target.value)}>
              {emps.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.code})
                </option>
              ))}
            </Select>

            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                aria-label="Search employees"
                className="pl-9"
                placeholder="Filter employees..."
                value={eq}
                onChange={(e) => setEq(e.target.value)}
              />
            </div>

            <div className="scroll-thin max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {filteredEmps.map((e) => {
                const count = empProjects(e.id).length
                const active = eid === e.id
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setEid(e.id)}
                    className={cx(
                      'flex w-full items-center gap-2.5 rounded-[12px] border px-3 py-2 text-left transition',
                      active
                        ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                        : 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                    )}
                  >
                    <Avatar name={e.name} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{e.name}</span>
                      <span className="font-mono-num block text-xs text-[var(--muted)]">{e.code}</span>
                    </span>
                    <span className="font-mono-num rounded-[8px] bg-[var(--card)] px-2 py-0.5 text-xs font-semibold text-[var(--ink)]">
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          </Card>

          {/* Right 8 cols: Project Checkboxes */}
          <div className="space-y-4 lg:col-span-8">
            <Card
              title={selectedEmp ? `Projects for ${selectedEmp.name} (${eDraft.length}/${projects.length})` : 'Projects'}
              action={
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setEDraft(projects.map((x) => x.id))}>
                    Select All
                  </Button>
                  {eDraft.length > 0 && (
                    <Button type="button" size="sm" variant="danger" icon={<Trash2 size={14} />} onClick={() => setEDraft([])}>
                      Clear All
                    </Button>
                  )}
                </div>
              }
            >
              {projects.length === 0 ? (
                <Empty title="No active projects" />
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {projects.map((x) => {
                    const checked = eDraft.includes(x.id)
                    return (
                      <label
                        key={x.id}
                        className={cx(
                          'flex cursor-pointer items-center gap-3 rounded-[12px] border px-3.5 py-3 text-sm transition',
                          checked
                            ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--ink)]'
                            : 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--brand-btn)]"
                          checked={checked}
                          onChange={() => setEDraft((d) => (d.includes(x.id) ? d.filter((y) => y !== x.id) : [...d, x.id]))}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="font-mono-num block text-xs font-bold text-[var(--medium-fg)]">{x.code}</span>
                          <span className="block truncate font-medium">{x.name}</span>
                        </span>
                        <span className="font-mono-num shrink-0 text-xs text-[var(--muted)]">{fmtH(x.allocated_hours)}</span>
                      </label>
                    )
                  })}
                </div>
              )}
            </Card>

            <Card className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" variant="outline" onClick={() => setEDraft(empProjects(eid))}>
                Reset Changes
              </Button>
              <Button type="button" variant="success" size="lg" icon={<CheckCircle2 size={16} />} onClick={saveByEmployee}>
                Save Assignments
              </Button>
            </Card>
          </div>
        </div>
      )}
    </Page>
  )
}
