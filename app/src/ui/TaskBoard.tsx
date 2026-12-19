import { useMemo, useState } from 'react'
import { Calendar, GripVertical, Plus, Search, Trash2 } from 'lucide-react'
import { Avatar, Button, Card, Empty, Field, Input, Modal, Pill, Select, Textarea, run, useStore } from './kit'
import { deleteTask, moveTask, saveTask } from '../lib/actions'
import { fmtDate, today } from '../lib/dates'
import { empName, tasksForProject, templateStages } from '../lib/logic'
import type { Project, TaskPriority, TaskStatus, WorkTask } from '../lib/types'

const COLUMNS: { status: TaskStatus; label: string; dot: string; tone: 'muted' | 'indigo' | 'amber' | 'green' }[] = [
  { status: 'todo', label: 'To-do', dot: 'var(--muted-2)', tone: 'muted' },
  { status: 'in_progress', label: 'In Progress', dot: 'var(--indigo)', tone: 'indigo' },
  { status: 'in_review', label: 'Internal Review', dot: 'var(--warn-fg)', tone: 'amber' },
  { status: 'client_review', label: 'Client Review', dot: '#0D9488', tone: 'indigo' },
  { status: 'done', label: 'Done', dot: 'var(--emerald)', tone: 'green' },
]

export function TaskBoard({ project, readOnly = false }: { project: Project; readOnly?: boolean }) {
  const store = useStore()
  const stages = templateStages(project).map((s) => s.name)
  const assignIds = new Set(store.all('assignments').filter((a) => a.project_id === project.id).map((a) => a.employee_id))
  const team = store.all('employees').filter((e) => e.status === 'active' && (assignIds.size === 0 || assignIds.has(e.id) || e.role === 'employee'))

  const [query, setQuery] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropCol, setDropCol] = useState<TaskStatus | null>(null)
  const [editing, setEditing] = useState<Partial<WorkTask> | null>(null)

  const tasks = tasksForProject(project.id)
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tasks.filter((t) => {
      if (stageFilter && t.stage !== stageFilter) return false
      if (!q) return true
      return (
        t.code.toLowerCase().includes(q)
        || t.title.toLowerCase().includes(q)
        || t.description.toLowerCase().includes(q)
        || empName(t.assignee_id).toLowerCase().includes(q)
      )
    })
  }, [tasks, query, stageFilter])

  function openNew(status: TaskStatus = 'todo') {
    setEditing({
      project_id: project.id,
      stage: stages[0] ?? 'General',
      title: '',
      description: '',
      status,
      priority: 'Medium',
      assignee_id: team[0]?.id ?? null,
      due_date: today(),
    })
  }

  function handleSave() {
    if (!editing) return
    run(() => {
      saveTask({
        id: editing.id,
        project_id: project.id,
        stage: editing.stage ?? stages[0] ?? 'General',
        title: editing.title ?? '',
        description: editing.description ?? '',
        status: (editing.status ?? 'todo') as TaskStatus,
        priority: (editing.priority ?? 'Medium') as TaskPriority,
        assignee_id: editing.assignee_id || null,
        due_date: editing.due_date || null,
      })
      setEditing(null)
    }, editing.id ? 'Task updated' : 'Task created')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] max-w-xs flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks, codes, or assignee..."
              aria-label="Search project tasks"
              className="h-9 pl-8 text-xs"
            />
          </div>
          <Select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter tasks by stage"
            className="h-9 w-auto min-w-[140px] text-xs"
          >
            <option value="">All stages</option>
            {stages.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </div>
        {!readOnly && (
          <Button size="sm" icon={<Plus size={14} />} onClick={() => openNew('todo')}>
            Add Task
          </Button>
        )}
      </div>

      {tasks.length === 0 ? (
        <Card>
          <Empty
            title="No tasks yet for this project"
            text="Break client deliverables into trackable Kanban tasks linked to workflow stages."
            action={!readOnly ? <Button size="sm" icon={<Plus size={14} />} onClick={() => openNew('todo')}>Create first task</Button> : undefined}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.status)
            const isTarget = dropCol === col.status
            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  if (readOnly) return
                  e.preventDefault()
                  setDropCol(col.status)
                }}
                onDragLeave={() => setDropCol((c) => (c === col.status ? null : c))}
                onDrop={(e) => {
                  e.preventDefault()
                  setDropCol(null)
                  if (!readOnly && dragId) {
                    run(() => moveTask(dragId, col.status), `Moved to ${col.label}`)
                  }
                  setDragId(null)
                }}
                className={`flex min-h-[260px] flex-col rounded-[18px] border p-3 transition ${
                  isTarget
                    ? 'border-[var(--emerald)] bg-[var(--high-bg)]/35'
                    : 'border-[var(--border-soft)] bg-[var(--tile)]/55'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: col.dot }} />
                    <span className="text-xs font-semibold text-[var(--ink)]">{col.label}</span>
                  </div>
                  <span className="rounded-full bg-[var(--card)] px-2 py-0.5 font-mono-num text-xs font-semibold text-[var(--muted)]">
                    {colTasks.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {colTasks.map((t) => {
                    const prioTone = t.priority === 'High' ? 'red' : t.priority === 'Medium' ? 'amber' : 'muted'
                    return (
                      <div
                        key={t.id}
                        draggable={!readOnly}
                        onDragStart={() => setDragId(t.id)}
                        onDragEnd={() => { setDragId(null); setDropCol(null) }}
                        className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--card)] p-3 shadow-[var(--shadow-card)] transition hover:border-[var(--border-hover)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-mono-num text-xs text-[var(--muted)]">
                            {!readOnly && <GripVertical size={12} className="cursor-grab text-[var(--muted-2)]" />}
                            <span>{t.code}</span>
                          </div>
                          <Pill tone={prioTone}>{t.priority}</Pill>
                        </div>

                        <button
                          type="button"
                          onClick={() => !readOnly && setEditing(t)}
                          className="mt-1.5 block w-full text-left text-sm font-semibold leading-snug text-[var(--ink)] hover:text-[var(--emerald)]"
                        >
                          {t.title}
                        </button>
                        {t.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-[var(--muted)]">{t.description}</p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-xs">
                          <Pill tone="indigo">{t.stage || 'General'}</Pill>
                          {t.due_date && (
                            <span className="inline-flex items-center gap-1 font-mono-num text-xs text-[var(--muted)]">
                              <Calendar size={11} /> {fmtDate(t.due_date, true)}
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 space-y-2 border-t border-[var(--border-soft)] pt-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {t.assignee_id ? (
                              <>
                                <Avatar name={empName(t.assignee_id)} size={20} />
                                <span className="truncate text-xs text-[var(--ink)]">{empName(t.assignee_id)}</span>
                              </>
                            ) : (
                              <span className="text-xs text-[var(--muted)]">Unassigned</span>
                            )}
                          </div>
                          {!readOnly && (
                            <select
                              aria-label={`Move ${t.code} column`}
                              value={t.status}
                              onChange={(e) => run(() => moveTask(t.id, e.target.value as TaskStatus), `Moved ${t.code}`)}
                              className="h-7 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--tile)] px-2 text-xs font-medium text-[var(--ink)]"
                            >
                              {COLUMNS.map((c) => <option key={c.status} value={c.status}>{c.label}</option>)}
                            </select>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit Task ${editing.code ?? ''}` : 'Create Project Task'}
        footer={editing && (
          <div className="flex w-full items-center justify-between gap-2">
            {editing.id ? (
              <Button
                variant="outline"
                size="sm"
                className="!border-[var(--low-border)] !text-[var(--low-fg)]"
                icon={<Trash2 size={14} />}
                onClick={() => run(() => { deleteTask(editing.id!); setEditing(null) }, 'Task deleted')}
              >
                Delete
              </Button>
            ) : <span />}
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={handleSave}>Save Task</Button>
            </div>
          </div>
        )}
      >
        {editing && (
          <div className="space-y-3">
            <Field label="Title" required>
              <Input
                aria-label="Task title"
                maxLength={120}
                value={editing.title ?? ''}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="e.g. Build checkout payment webhooks"
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Stage">
                <Select aria-label="Task stage" value={editing.stage ?? stages[0] ?? ''} onChange={(e) => setEditing({ ...editing, stage: e.target.value })}>
                  {stages.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="Column Status">
                <Select aria-label="Task status" value={editing.status ?? 'todo'} onChange={(e) => setEditing({ ...editing, status: e.target.value as TaskStatus })}>
                  {COLUMNS.map((c) => <option key={c.status} value={c.status}>{c.label}</option>)}
                </Select>
              </Field>
              <Field label="Priority">
                <Select aria-label="Task priority" value={editing.priority ?? 'Medium'} onChange={(e) => setEditing({ ...editing, priority: e.target.value as TaskPriority })}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </Select>
              </Field>
              <Field label="Assignee">
                <Select aria-label="Task assignee" value={editing.assignee_id ?? ''} onChange={(e) => setEditing({ ...editing, assignee_id: e.target.value || null })}>
                  <option value="">Unassigned</option>
                  {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Due Date">
              <Input aria-label="Task due date" type="date" value={editing.due_date ?? ''} onChange={(e) => setEditing({ ...editing, due_date: e.target.value || null })} />
            </Field>
            <Field label="Description">
              <Textarea aria-label="Task description" value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Acceptance criteria or notes..." />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  )
}
