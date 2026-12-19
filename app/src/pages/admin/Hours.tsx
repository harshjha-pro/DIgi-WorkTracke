import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, FileEdit, Lock, Pencil, History, Trash2 } from 'lucide-react'
import { Avatar, Button, Card, Confirm, Empty, Field, Info, Input, Modal, Page, Pill, Select, Textarea, run, usePaged, useStore } from '../../ui/kit'
import { adminDeleteEntry, adminSaveEntry } from '../../lib/actions'
import { addDays, fmtDate, fmtDateTime, today, weekStart } from '../../lib/dates'
import { empName, fmtH, isDateLocked, projectLabel, settings, sumH, templateStages } from '../../lib/logic'
import { exportCsv, exportPdf, type Col } from '../../lib/export'
import { INTERNAL_CATEGORIES, type WorkEntry } from '../../lib/types'

export default function Hours() {
  const store = useStore()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [emp, setEmp] = useState(sp.get('emp') ?? '')
  const [proj, setProj] = useState(sp.get('project') ?? '')
  const [from, setFrom] = useState(sp.get('from') ?? (sp.get('emp') || sp.get('project') ? addDays(today(), -30) : weekStart(today())))
  const [to, setTo] = useState(sp.get('to') ?? today())
  const [loc, setLoc] = useState('')
  const [stage, setStage] = useState('')
  const [edit, setEdit] = useState<WorkEntry | null>(null)
  const employees = store.all('employees').filter((e) => e.role === 'employee').sort((a, b) => a.name.localeCompare(b.name))
  const projects = [...store.all('projects')].sort((a, b) => a.code.localeCompare(b.code))
  const rows = store.all('entries')
    .filter((e) => (!emp || e.employee_id === emp) && (!proj || (proj.startsWith('c:') ? e.category === proj.slice(2) : e.project_id === proj)) && e.date >= from && e.date <= to && (!loc || e.location === loc) && (!stage || e.stage === stage))
    .sort((a, b) => b.date.localeCompare(a.date) || empName(a.employee_id).localeCompare(empName(b.employee_id)))
  const { slice, pager } = usePaged(rows, 15)
  const stages = [...new Set(store.all('entries').map((e) => e.stage).filter(Boolean))].sort() as string[]
  const pendingCorr = store.all('corrections').filter((c) => c.status === 'Pending').length

  const cols: Col<WorkEntry>[] = [
    { header: 'Employee', value: (e) => empName(e.employee_id) },
    { header: 'Date', value: (e) => e.date },
    { header: 'Project', value: (e) => projectLabel(e) },
    { header: 'Stage', value: (e) => e.stage ?? 'Internal' },
    { header: 'Hours', value: (e) => e.hours },
    { header: 'Location', value: (e) => e.location },
    { header: 'Description', value: (e) => e.description },
    { header: 'Deliverable', value: (e) => e.deliverable },
    { header: 'Last modified by', value: (e) => (e.updated_by_role === 'admin' ? `Admin — ${e.updated_by_name}` : e.updated_by_name ?? '') },
  ]

  return (
    <Page title="Organization Work Entries" subtitle="View and correct any work entry across the organization"
      actions={<Button size="sm" variant="secondary" icon={<FileEdit size={14} />} onClick={() => nav('/admin/corrections')}>Corrections{pendingCorr ? ` (${pendingCorr})` : ''}</Button>}>
      <Card className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3">
        <Select aria-label="Filter by employee" value={emp} onChange={(e) => setEmp(e.target.value)}><option value="">All Employees</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
        <Select aria-label="Filter by project" value={proj} onChange={(e) => setProj(e.target.value)}><option value="">All Projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}<optgroup label="Internal">{INTERNAL_CATEGORIES.map((c) => <option key={c} value={`c:${c}`}>{c}</option>)}</optgroup></Select>
        <Select aria-label="Filter by stage" value={stage} onChange={(e) => setStage(e.target.value)}><option value="">All Stages</option>{stages.map((s) => <option key={s}>{s}</option>)}</Select>
        <Select aria-label="Filter by location" value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">All Locations</option>{settings().locations.map((l) => <option key={l}>{l}</option>)}</Select>
        <Input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input aria-label="To date" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm text-muted">{rows.length} entries · <b className="text-ink">{fmtH(sumH(rows))}</b></span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" icon={<Download size={14} />} disabled={!rows.length} onClick={() => exportCsv(`work-entries-${from}_${to}`, cols, rows)}>CSV</Button>
          <Button size="sm" variant="outline" icon={<Download size={14} />} disabled={!rows.length} onClick={() => exportPdf(`work-entries-${from}_${to}`, 'Organization Work Entries', `${fmtDate(from, true)} – ${fmtDate(to, true)} · ${rows.length} entries · ${fmtH(sumH(rows))}`, cols, rows)}>PDF</Button>
        </div>
      </div>
      <Card pad={false}>
        {slice.length === 0 ? <Empty title="No entries match these filters" text="Try widening the date range or clearing a filter." /> : slice.map((e) => {
          const locked = isDateLocked(e.date)
          return (
            <div key={e.id} role="button" tabIndex={0} onClick={() => setEdit(e)} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setEdit(e) } }} className="flex w-full cursor-pointer items-start gap-3 border-b border-[var(--border-soft)] px-4 py-3 text-left transition last:border-0 hover:bg-[var(--tile)]/60">
              <Avatar name={empName(e.employee_id)} size={32} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">{empName(e.employee_id)} <span className="text-xs font-normal text-[var(--muted)]">{fmtDate(e.date)}</span>{locked && <Lock size={12} className="text-[var(--muted)]" />}</div>
                <div className="truncate text-xs text-[var(--ink)]">{projectLabel(e)} · {e.stage ?? 'Internal'}</div>
                <div className="truncate text-xs text-[var(--muted)]">{e.location}{e.description && ` · ${e.description}`}{e.deliverable && ` · ${e.deliverable}`}</div>
                {e.deliverable_url && (
                  <a href={e.deliverable_url} target="_blank" rel="noopener noreferrer" onClick={(ev) => ev.stopPropagation()} className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--medium-fg)] hover:underline">
                    Proof link ↗
                  </a>
                )}
                {e.updated_by_role === 'admin' && <div className="text-xs text-[var(--medium-fg)]">Modified by Admin — {e.updated_by_name}</div>}
              </div>
              <div className="flex flex-col items-end gap-1"><b className="font-mono-num text-sm text-[var(--ink)]">{fmtH(e.hours)}</b><Pencil size={13} className="text-[var(--muted)]" /></div>
            </div>
          )
        })}
      </Card>
      {pager}
      {edit && <EditEntryModal entry={edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

export function EditEntryModal({ entry, onClose }: { entry: WorkEntry; onClose: () => void }) {
  const store = useStore()
  const [e, setE] = useState<WorkEntry>(entry)
  const [del, setDel] = useState(false)
  const [showAudit, setShowAudit] = useState(false)
  const sel = e.project_id ? `p:${e.project_id}` : `c:${e.category}`
  const p = store.get('projects', e.project_id)
  const employees = store.all('employees').filter((x) => x.role === 'employee').sort((a, b) => a.name.localeCompare(b.name))
  const history = store.all('audit').filter((a) => a.entity === 'entry' && a.entity_id === entry.id).sort((a, b) => b.at.localeCompare(a.at))
  const locked = isDateLocked(entry.date)
  return (
    <Modal open onClose={onClose} title="Edit work entry" wide
      footer={<>
        <Button variant="outline" className="!border-red-300 !text-red-600" icon={<Trash2 size={14} />} onClick={() => setDel(true)}>Delete</Button>
        <Button block onClick={() => { if (run(() => adminSaveEntry(e), 'Entry updated — recorded in audit trail')) onClose() }}>Save</Button>
      </>}>
      <div className="space-y-3">
        {locked && <Info tone="amber" icon={<Lock size={14} className="mt-0.5 shrink-0" />}>This entry is in a locked week. Admin edits are allowed and are recorded as “Modified by Admin”.</Info>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Employee (reassign)"><Select value={e.employee_id} onChange={(x) => setE({ ...e, employee_id: x.target.value })}>{employees.map((x) => <option key={x.id} value={x.id}>{x.name}{x.status !== 'active' ? ' (offboarded)' : ''}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></Field>
        </div>
        <Field label="Project (reassign)">
          <Select value={sel} onChange={(x) => { const v = x.target.value; setE({ ...e, project_id: v.startsWith('p:') ? v.slice(2) : null, category: v.startsWith('c:') ? v.slice(2) : null, stage: null }) }}>
            {store.all('projects').map((x) => <option key={x.id} value={`p:${x.id}`}>{x.code} — {x.name}{x.status === 'archived' ? ' (archived)' : ''}</option>)}
            <optgroup label="Internal">{INTERNAL_CATEGORIES.map((c) => <option key={c} value={`c:${c}`}>{c}</option>)}</optgroup>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {p && (
            <Field label="Stage"><Select value={e.stage ?? ''} onChange={(x) => setE({ ...e, stage: x.target.value })}><option value="">Select</option>{templateStages(p).map((s) => <option key={s.name}>{s.name}</option>)}{e.stage && !templateStages(p).some((s) => s.name === e.stage) && <option>{e.stage}</option>}</Select></Field>
          )}
          <Field label="Hours"><Select value={e.hours} onChange={(x) => setE({ ...e, hours: Number(x.target.value) })}>{Array.from({ length: 32 }, (_, i) => (i + 1) / 4).map((h) => <option key={h} value={h}>{fmtH(h)}</option>)}</Select></Field>
          <Field label="Location"><Select value={e.location} onChange={(x) => setE({ ...e, location: x.target.value })}>{[...new Set([...settings().locations, e.location])].map((l) => <option key={l}>{l}</option>)}</Select></Field>
        </div>
        <Field label="Description"><Textarea rows={2} maxLength={150} value={e.description} onChange={(x) => setE({ ...e, description: x.target.value })} /></Field>
        <Field label="Deliverable"><Input value={e.deliverable} onChange={(x) => setE({ ...e, deliverable: x.target.value })} /></Field>
        <Field label="Proof URL"><Input type="url" placeholder="https://..." value={e.deliverable_url ?? ''} onChange={(x) => setE({ ...e, deliverable_url: x.target.value })} /></Field>
        <div className="rounded-xl bg-bg p-3 text-xs text-muted">
          <div>Created: {fmtDateTime(entry.created_at)}</div>
          <div>Last modified: {fmtDateTime(entry.updated_at)} by {entry.updated_by_role === 'admin' ? `Admin — ${entry.updated_by_name}` : entry.updated_by_name}</div>
          <div>Lock status: {locked ? 'Locked' : 'Unlocked'}</div>
          <button className="mt-1 flex items-center gap-1 font-semibold text-brand" onClick={() => setShowAudit((s) => !s)}><History size={12} /> Audit trail ({history.length})</button>
          {showAudit && history.map((h) => (
            <div key={h.id} className="mt-1 border-t border-line pt-1"><Pill>{h.action}</Pill> {h.actor_name} · {fmtDateTime(h.at)}{h.details.note ? ` · ${h.details.note}` : ''}</div>
          ))}
        </div>
      </div>
      <Confirm open={del} title="Delete entry?" danger confirmLabel="Delete" text="The deletion is recorded in the audit trail." onClose={() => setDel(false)}
        onConfirm={() => { run(() => adminDeleteEntry(entry.id), 'Entry deleted'); setDel(false); onClose() }} />
    </Modal>
  )
}
