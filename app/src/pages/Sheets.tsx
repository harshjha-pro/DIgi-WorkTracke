import { useEffect, useMemo, useState } from 'react'
import {
  Check, Copy, ExternalLink, FileText, Globe, Link2, Lock, Plus, Search, ShieldCheck, Table2, Trash2, X,
} from 'lucide-react'
import { Button, Card, Empty, Field, Input, Modal, Page, Pill, Select, cx, run, toast, useStore } from '../ui/kit'
import { currentUser, deleteWorkSheet, saveWorkSheet } from '../lib/actions'
import type { SheetColType, SheetColumn, SheetRow, WorkSheet } from '../lib/types'

type PresetKey = 'smm' | 'seo' | 'blank'

const PRESETS: Record<PresetKey, { label: string; desc: string; columns: Omit<SheetColumn, 'id'>[]; rows: string[] }> = {
  smm: {
    label: 'SMM Project Tracker',
    desc: 'Ready for reels, posts, captions & True/False approval toggles',
    columns: [
      { name: 'Platform', type: 'text' },
      { name: 'Content / Topic', type: 'text' },
      { name: 'Designed', type: 'boolean' },
      { name: 'Scheduled', type: 'boolean' },
      { name: 'Posted', type: 'boolean' },
      { name: 'Client Approved', type: 'boolean' },
      { name: 'Post Link', type: 'link' },
    ],
    rows: ['Instagram Reels', 'Carousel Post', 'Story Sequence', 'LinkedIn Post'],
  },
  seo: {
    label: 'Campaign / SEO Checklist',
    desc: 'Track deliverables, dates, and True/False completion status',
    columns: [
      { name: 'Task Owner', type: 'text' },
      { name: 'Due Date', type: 'date' },
      { name: 'Completed', type: 'boolean' },
      { name: 'Reviewed', type: 'boolean' },
      { name: 'Doc Link', type: 'link' },
    ],
    rows: ['Keyword Audit', 'On-Page Optimization', 'Backlink Outreach', 'Monthly Report'],
  },
  blank: {
    label: 'Blank Custom Sheet',
    desc: 'Start with 2 columns and customize everything yourself',
    columns: [
      { name: 'Details', type: 'text' },
      { name: 'Done', type: 'boolean' },
    ],
    rows: ['Row 1', 'Row 2'],
  },
}

const colId = () => `col_${Math.random().toString(36).slice(2, 8)}`
const rowId = () => `row_${Math.random().toString(36).slice(2, 8)}`

export default function Sheets({ admin }: { admin?: boolean }) {
  const store = useStore()
  const u = currentUser()!
  const projects = store.all('projects').filter((p) => p.status !== 'archived')
  const allSheets = store.all('sheets')

  const [filter, setFilter] = useState<'all' | 'mine' | 'public'>('all')
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(() => allSheets[0]?.id ?? null)

  // 5-Question Quick Create Wizard state
  const [wizardOpen, setWizardOpen] = useState(false)
  const [step, setStep] = useState(1)
  const [wTitle, setWTitle] = useState('')
  const [wProjectId, setWProjectId] = useState('')
  const [wPreset, setWPreset] = useState<PresetKey>('smm')
  const [wCols, setWCols] = useState<SheetColumn[]>(() =>
    PRESETS.smm.columns.map((c) => ({ ...c, id: colId() })),
  )
  const [wRows, setWRows] = useState<string[]>(PRESETS.smm.rows)
  const [wPublic, setWPublic] = useState(true)

  // Inline column edit modal/popover state
  const [editingCol, setEditingCol] = useState<SheetColumn | null>(null)
  const [newColName, setNewColName] = useState('')
  const [newColType, setNewColType] = useState<SheetColType>('boolean')
  const [addColOpen, setAddColOpen] = useState(false)

  const visibleSheets = useMemo(() => {
    const query = q.trim().toLowerCase()
    return allSheets
      .filter((s) => {
        if (filter === 'mine' && s.owner_id !== u.id) return false
        if (filter === 'public' && !s.is_public) return false
        if (query && !s.title.toLowerCase().includes(query) && !s.owner_name.toLowerCase().includes(query)) return false
        return true
      })
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  }, [allSheets, filter, q, u.id])

  const active: WorkSheet | undefined =
    visibleSheets.find((s) => s.id === selectedId) ?? visibleSheets[0]

  const canManage = Boolean(active && (admin || active.owner_id === u.id))
  const canEdit = Boolean(active && (canManage || active.allow_team_edit))

  const [slugDraft, setSlugDraft] = useState('')
  const [resUrlDraft, setResUrlDraft] = useState('')
  const [resLabelDraft, setResLabelDraft] = useState('')

  useEffect(() => {
    setSlugDraft(active?.public_token ?? '')
    setResUrlDraft(active?.resource_url ?? '')
    setResLabelDraft(active?.resource_label ?? '')
  }, [active?.id, active?.public_token, active?.resource_url, active?.resource_label])

  const openWizard = () => {
    setStep(1)
    setWTitle('')
    setWProjectId('')
    setWPreset('smm')
    setWCols(PRESETS.smm.columns.map((c) => ({ ...c, id: colId() })))
    setWRows([...PRESETS.smm.rows])
    setWPublic(true)
    setWizardOpen(true)
  }

  const applyPreset = (key: PresetKey) => {
    setWPreset(key)
    setWCols(PRESETS[key].columns.map((c) => ({ ...c, id: colId() })))
    setWRows([...PRESETS[key].rows])
  }

  const createFromWizard = () => {
    const cleanCols = wCols.filter((c) => c.name.trim())
    const cleanRows: SheetRow[] = wRows
      .filter((r) => r.trim())
      .map((label) => ({
        id: rowId(),
        label: label.trim(),
        cells: Object.fromEntries(cleanCols.map((c) => [c.id, c.type === 'boolean' ? false : ''])),
      }))
    let created: WorkSheet | null = null
    const ok = run(() => {
      created = saveWorkSheet({
        title: wTitle.trim() || PRESETS[wPreset].label,
        project_id: wProjectId || null,
        columns: cleanCols.map((c) => ({ ...c, name: c.name.trim() })),
        rows: cleanRows,
        is_public: wPublic,
      })
    }, 'Sheet created')
    if (ok && created) {
      setSelectedId((created as WorkSheet).id)
      setWizardOpen(false)
    }
  }

  const mutateActive = (patch: Partial<WorkSheet>, msg?: string) => {
    if (!active) return
    run(() => {
      saveWorkSheet({
        id: active.id,
        title: patch.title ?? active.title,
        project_id: patch.project_id !== undefined ? patch.project_id : active.project_id,
        columns: patch.columns ?? active.columns,
        rows: patch.rows ?? active.rows,
        is_public: patch.is_public !== undefined ? patch.is_public : active.is_public,
        public_token: patch.public_token ?? active.public_token,
        resource_url: patch.resource_url !== undefined ? patch.resource_url : active.resource_url,
        resource_label: patch.resource_label !== undefined ? patch.resource_label : active.resource_label,
        allow_team_edit: patch.allow_team_edit !== undefined ? patch.allow_team_edit : active.allow_team_edit,
      })
    }, msg)
  }

  const publicUrl = active ? `${window.location.origin}/#/sheet/${active.public_token}` : ''

  const copyPublicLink = () => {
    if (!active) return
    if (!active.is_public) {
      mutateActive({ is_public: true }, 'Public link enabled')
    }
    void navigator.clipboard?.writeText(publicUrl)
    toast('Public link copied to clipboard')
  }

  const addRow = () => {
    if (!active) return
    const nextRow: SheetRow = {
      id: rowId(),
      label: `Item ${active.rows.length + 1}`,
      cells: Object.fromEntries(active.columns.map((c) => [c.id, c.type === 'boolean' ? false : ''])),
    }
    mutateActive({ rows: [...active.rows, nextRow] })
  }

  const updateRowLabel = (rId: string, label: string) => {
    if (!active) return
    mutateActive({ rows: active.rows.map((r) => (r.id === rId ? { ...r, label } : r)) })
  }

  const updateCell = (rId: string, cId: string, val: string | boolean) => {
    if (!active) return
    mutateActive({
      rows: active.rows.map((r) => (r.id === rId ? { ...r, cells: { ...r.cells, [cId]: val } } : r)),
    })
  }

  const removeRow = (rId: string) => {
    if (!active) return
    mutateActive({ rows: active.rows.filter((r) => r.id !== rId) }, 'Row removed')
  }

  const handleAddColumn = () => {
    if (!active) return
    const name = newColName.trim()
    if (!name) return toast('Enter a column name.', 'err')
    const nc: SheetColumn = { id: colId(), name, type: newColType }
    const nextRows = active.rows.map((r) => ({
      ...r,
      cells: { ...r.cells, [nc.id]: nc.type === 'boolean' ? false : '' },
    }))
    mutateActive({ columns: [...active.columns, nc], rows: nextRows }, 'Column added')
    setNewColName('')
    setNewColType('boolean')
    setAddColOpen(false)
  }

  const saveColEdit = () => {
    if (!active || !editingCol) return
    if (!editingCol.name.trim()) return toast('Column name is required.', 'err')
    mutateActive({
      columns: active.columns.map((c) => (c.id === editingCol.id ? { ...editingCol, name: editingCol.name.trim() } : c)),
    }, 'Column updated')
    setEditingCol(null)
  }

  const deleteCol = (cId: string) => {
    if (!active) return
    if (active.columns.length <= 1) return toast('Keep at least one column.', 'err')
    mutateActive({
      columns: active.columns.filter((c) => c.id !== cId),
      rows: active.rows.map((r) => {
        const next = { ...r.cells }
        delete next[cId]
        return { ...r, cells: next }
      }),
    }, 'Column removed')
    setEditingCol(null)
  }

  return (
    <Page
      title="Work Tracker Sheets"
      subtitle={admin ? 'Review team sheets or create custom Google-Sheet-style trackers' : 'Create custom SMM & project sheets with True/False toggles and public share links'}
      actions={
        <Button variant="primary" icon={<Plus size={16} />} onClick={openWizard}>
          New Sheet
        </Button>
      }
    >
      {/* Top Filter & Search Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { k: 'all', label: `All (${allSheets.length})` },
              { k: 'mine', label: `Mine (${allSheets.filter((s) => s.owner_id === u.id).length})` },
              { k: 'public', label: `Public (${allSheets.filter((s) => s.is_public).length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setFilter(tab.k)}
              className={cx(
                'cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition',
                filter === tab.k
                  ? 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-white'
                  : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search sheets..."
            className="!h-9 !pl-9 text-xs"
          />
        </div>
      </div>

      {visibleSheets.length === 0 ? (
        <Card>
          <Empty
            icon={<Table2 size={24} />}
            title="No work tracker sheets yet"
            text="Answer 5 quick questions to launch an SMM or custom sheet with True/False columns and a public share link."
            action={
              <Button variant="primary" icon={<Plus size={15} />} onClick={openWizard}>
                Create Your First Sheet
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 3 Cols: Sheets List */}
          <div className="space-y-2 lg:col-span-3">
            {visibleSheets.map((s) => {
              const on = active?.id === s.id
              const proj = s.project_id ? store.get('projects', s.project_id) : undefined
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={cx(
                    'w-full cursor-pointer rounded-[14px] border p-3.5 text-left transition',
                    on
                      ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)]/60 shadow-xs'
                      : 'border-[var(--border-soft)] bg-[var(--card)] hover:border-[var(--border-hover)]',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--ink)]">{s.title}</div>
                    <Pill tone={s.is_public ? 'Approved' : 'Pending'}>
                      {s.is_public ? 'Public' : 'Private'}
                    </Pill>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                    <span>{s.owner_name}</span>
                    {proj && <span className="font-mono-num text-[var(--medium-fg)]">· {proj.code}</span>}
                    <span>· {s.rows.length} rows</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Right 9 Cols: Interactive Google-Sheet Grid */}
          {active && (
            <div className="min-w-0 space-y-4 lg:col-span-9">
              <Card className="space-y-4">
                {/* Sheet Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-soft)] pb-3">
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      aria-label="Sheet title"
                      defaultValue={active.title}
                      key={active.id}
                      disabled={!canEdit}
                      onBlur={(e) => {
                        const next = e.target.value.trim()
                        if (next && next !== active.title) mutateActive({ title: next }, 'Sheet renamed')
                      }}
                      className="w-full bg-transparent text-lg font-bold text-[var(--ink)] focus:outline-none disabled:cursor-default"
                    />
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                      <span>Author: <b className="text-[var(--ink)]">{active.owner_name}</b></span>
                      <span>· {canEdit ? 'Click any column, row, or cell to edit' : 'View only (needs author permission to edit)'}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManage && (
                      <Button
                        size="sm"
                        variant={active.allow_team_edit ? 'primary' : 'outline'}
                        icon={<ShieldCheck size={14} />}
                        onClick={() =>
                          mutateActive(
                            { allow_team_edit: !active.allow_team_edit },
                            active.allow_team_edit ? 'Restricted edits to Author & Admin' : 'Team permitted to edit sheet & Drive/PDF links',
                          )
                        }
                      >
                        {active.allow_team_edit ? 'Team Edit: Allowed' : 'Author Only'}
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        size="sm"
                        variant={active.is_public ? 'success' : 'warning'}
                        icon={active.is_public ? <Globe size={14} /> : <Lock size={14} />}
                        onClick={() => mutateActive({ is_public: !active.is_public }, active.is_public ? 'Set to Private' : 'Public share enabled')}
                      >
                        {active.is_public ? 'Public: ON' : 'Public: OFF'}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" icon={<Copy size={14} />} onClick={copyPublicLink}>
                      Copy Share Link
                    </Button>
                    {active.is_public && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<ExternalLink size={14} />}
                        onClick={() => window.open(publicUrl, '_blank', 'noopener,noreferrer')}
                      >
                        Preview
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        size="sm"
                        variant="danger"
                        icon={<Trash2 size={14} />}
                        onClick={() => run(() => deleteWorkSheet(active.id), 'Sheet deleted')}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>

                {/* Custom Share Link + Drive / PDF Attachment Bar */}
                <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/55 p-3.5 lg:grid-cols-12">
                  <div className="space-y-1.5 lg:col-span-5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                      <Link2 size={13} className="text-[var(--brand-btn)]" />
                      <span>Custom Share Link</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="hidden text-xs text-[var(--muted)] sm:inline">/#/sheet/</span>
                      <Input
                        aria-label="Custom share link slug"
                        value={slugDraft}
                        disabled={!canManage}
                        onChange={(e) => setSlugDraft(e.target.value)}
                        placeholder="smm-client-x"
                        className="!h-9 flex-1 font-mono-num text-xs"
                      />
                      {canManage && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => mutateActive({ public_token: slugDraft }, 'Share link saved')}
                        >
                          Save Link
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 lg:col-span-7">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                      <FileText size={13} className="text-[var(--orange-fg)]" />
                      <span>Google Drive / PDF Link on Sheet</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Input
                        aria-label="Drive or PDF label"
                        value={resLabelDraft}
                        disabled={!canEdit}
                        onChange={(e) => setResLabelDraft(e.target.value)}
                        placeholder="Label (e.g. Brief PDF / Drive)"
                        className="!h-9 w-full text-xs sm:w-44"
                      />
                      <Input
                        aria-label="Drive or PDF URL"
                        value={resUrlDraft}
                        disabled={!canEdit}
                        onChange={(e) => setResUrlDraft(e.target.value)}
                        placeholder="https://drive.google.com/... or PDF URL"
                        className="!h-9 min-w-[180px] flex-1 text-xs"
                      />
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() =>
                            mutateActive(
                              { resource_url: resUrlDraft, resource_label: resLabelDraft || 'Drive / PDF' },
                              'Drive / PDF link saved',
                            )
                          }
                        >
                          Save
                        </Button>
                      )}
                      {active.resource_url && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={<ExternalLink size={13} />}
                          onClick={() => window.open(active.resource_url, '_blank', 'noopener,noreferrer')}
                        >
                          Open
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Spreadsheet Grid */}
                <div className="overflow-x-auto rounded-[12px] border border-[var(--border-soft)]">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-soft)] bg-[var(--tile)]">
                        <th className="min-w-[180px] border-r border-[var(--border-soft)] px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                          Row / Item
                        </th>
                        {active.columns.map((c) => (
                          <th
                            key={c.id}
                            className="min-w-[130px] border-r border-[var(--border-soft)] px-3 py-2 text-left"
                          >
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => canEdit && setEditingCol({ ...c })}
                              title={canEdit ? 'Click to rename or change column type' : 'View only'}
                              className="flex w-full cursor-pointer items-center justify-between gap-1.5 text-left text-xs font-semibold text-[var(--ink)] hover:text-[var(--brand-btn)] disabled:cursor-default disabled:hover:text-[var(--ink)]"
                            >
                              <span className="truncate">{c.name}</span>
                              <span className="rounded bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--muted)]">
                                {c.type === 'boolean' ? 'T/F' : c.type}
                              </span>
                            </button>
                          </th>
                        ))}
                        <th className="w-28 px-2 py-2 text-center">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setAddColOpen(true)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed border-[var(--brand-btn)]/50 bg-[var(--medium-bg)]/60 px-2 py-1 text-xs font-semibold text-[var(--medium-fg)] hover:bg-[var(--medium-bg)]"
                            >
                              <Plus size={12} /> Column
                            </button>
                          )}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-soft)] bg-[var(--card)]">
                      {active.rows.map((r) => (
                        <tr key={r.id} className="group hover:bg-[var(--tile)]/35">
                          <td className="border-r border-[var(--border-soft)] px-2 py-1.5">
                            <input
                              type="text"
                              aria-label="Row name"
                              disabled={!canEdit}
                              defaultValue={r.label}
                              onBlur={(e) => {
                                if (e.target.value !== r.label) updateRowLabel(r.id, e.target.value)
                              }}
                              className="w-full rounded px-1.5 py-1 text-sm font-medium text-[var(--ink)] focus:bg-[var(--panel)] focus:outline-none disabled:cursor-default"
                            />
                          </td>
                          {active.columns.map((c) => {
                            const val = r.cells[c.id]
                            if (c.type === 'boolean') {
                              const on = Boolean(val)
                              return (
                                <td key={c.id} className="border-r border-[var(--border-soft)] px-2 py-1.5 text-center">
                                  <button
                                    type="button"
                                    disabled={!canEdit}
                                    onClick={() => canEdit && updateCell(r.id, c.id, !on)}
                                    className={cx(
                                      'inline-flex min-w-[78px] cursor-pointer items-center justify-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition active:scale-95 disabled:cursor-default',
                                      on
                                        ? 'border-[var(--high-border)] bg-[var(--high-bg)] text-[var(--high-fg)]'
                                        : 'border-[var(--border-soft)] bg-[var(--tile)] text-[var(--muted)] hover:border-[var(--low-border)] hover:text-[var(--low-fg)]',
                                    )}
                                  >
                                    {on ? <Check size={12} strokeWidth={2.5} /> : <X size={12} />}
                                    {on ? 'TRUE' : 'FALSE'}
                                  </button>
                                </td>
                              )
                            }
                            return (
                              <td key={c.id} className="border-r border-[var(--border-soft)] px-2 py-1.5">
                                <div className="flex items-center gap-1">
                                  <input
                                    type={c.type === 'date' ? 'date' : 'text'}
                                    disabled={!canEdit}
                                    defaultValue={typeof val === 'string' ? val : ''}
                                    placeholder={c.type === 'link' ? 'https://drive.google.com/...' : 'Type...'}
                                    onBlur={(e) => {
                                      if (e.target.value !== (val || '')) updateCell(r.id, c.id, e.target.value)
                                    }}
                                    className="w-full rounded px-1.5 py-1 text-xs text-[var(--ink)] placeholder-[var(--muted-2)] focus:bg-[var(--panel)] focus:outline-none disabled:cursor-default"
                                  />
                                  {c.type === 'link' && typeof val === 'string' && val.trim() && (
                                    <a
                                      href={val}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Open link"
                                      className="shrink-0 rounded p-1 text-[var(--medium-fg)] hover:bg-[var(--medium-bg)]"
                                    >
                                      <ExternalLink size={12} />
                                    </a>
                                  )}
                                </div>
                              </td>
                            )
                          })}
                          <td className="px-2 py-1.5 text-center">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => removeRow(r.id)}
                                aria-label="Delete row"
                                className="cursor-pointer rounded p-1 text-[var(--muted)] transition hover:bg-[var(--low-bg)] hover:text-[var(--low-fg)]"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {canEdit ? (
                    <Button size="sm" variant="warning" icon={<Plus size={14} />} onClick={addRow}>
                      Add Row
                    </Button>
                  ) : (
                    <span className="text-xs font-medium text-[var(--muted)]">Read-only view · Author permission required to edit</span>
                  )}
                  <span className="text-xs text-[var(--muted)]">
                    All edits save automatically {active.is_public ? 'and update your public link live' : ''}
                  </span>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* 5-Question Quick Sheet Builder Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title={`Quick Sheet Setup · Question ${step} of 5`}
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" onClick={() => (step > 1 ? setStep(step - 1) : setWizardOpen(false))}>
              {step > 1 ? 'Back' : 'Cancel'}
            </Button>
            {step < 5 ? (
              <Button variant="primary" onClick={() => setStep(step + 1)}>
                Next Question
              </Button>
            ) : (
              <Button variant="success" icon={<Check size={15} />} onClick={createFromWizard}>
                Create Sheet
              </Button>
            )}
          </div>
        }
      >
        {step === 1 && (
          <div className="space-y-4">
            <Field label="1. What is this sheet for?" required hint="e.g. SMM Content Tracker — April, Client Reel Calendar">
              <Input
                value={wTitle}
                onChange={(e) => setWTitle(e.target.value)}
                placeholder="e.g. SMM Project Tracker"
              />
            </Field>
            <Field label="Link to a Project (Optional)">
              <Select value={wProjectId} onChange={(e) => setWProjectId(e.target.value)}>
                <option value="">No project link / General</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="text-sm font-medium text-[var(--ink)]">2. Pick a starting layout</div>
            {(Object.keys(PRESETS) as PresetKey[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => applyPreset(k)}
                className={cx(
                  'w-full cursor-pointer rounded-[12px] border p-3.5 text-left transition',
                  wPreset === k
                    ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)]'
                    : 'border-[var(--border-soft)] bg-[var(--card)] hover:bg-[var(--tile)]',
                )}
              >
                <div className="font-semibold text-[var(--ink)]">{PRESETS[k].label}</div>
                <div className="mt-0.5 text-xs text-[var(--muted)]">{PRESETS[k].desc}</div>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--ink)]">3. Customize your columns</span>
              <Button
                size="sm"
                variant="outline"
                icon={<Plus size={13} />}
                onClick={() => setWCols([...wCols, { id: colId(), name: 'New Column', type: 'boolean' }])}
              >
                Add Column
              </Button>
            </div>
            <div className="space-y-2">
              {wCols.map((c, idx) => (
                <div key={c.id} className="flex items-center gap-2">
                  <Input
                    value={c.name}
                    onChange={(e) => setWCols(wCols.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                    placeholder="Column name"
                    className="flex-1"
                  />
                  <Select
                    value={c.type}
                    onChange={(e) => setWCols(wCols.map((x, i) => (i === idx ? { ...x, type: e.target.value as SheetColType } : x)))}
                    className="w-32 shrink-0"
                  >
                    <option value="text">Text</option>
                    <option value="boolean">True / False</option>
                    <option value="date">Date</option>
                    <option value="link">Link</option>
                  </Select>
                  {wCols.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setWCols(wCols.filter((_, i) => i !== idx))}
                      className="cursor-pointer rounded p-2 text-[var(--muted)] hover:bg-[var(--low-bg)] hover:text-[var(--low-fg)]"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--ink)]">4. Starting row names</span>
              <Button
                size="sm"
                variant="outline"
                icon={<Plus size={13} />}
                onClick={() => setWRows([...wRows, `Item ${wRows.length + 1}`])}
              >
                Add Row
              </Button>
            </div>
            <div className="space-y-2">
              {wRows.map((r, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    value={r}
                    onChange={(e) => setWRows(wRows.map((x, i) => (i === idx ? e.target.value : x)))}
                    placeholder="Row name"
                  />
                  {wRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setWRows(wRows.filter((_, i) => i !== idx))}
                      className="cursor-pointer rounded p-2 text-[var(--muted)] hover:bg-[var(--low-bg)] hover:text-[var(--low-fg)]"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="text-sm font-medium text-[var(--ink)]">5. Who can view this sheet?</div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setWPublic(true)}
                className={cx(
                  'flex w-full cursor-pointer items-start gap-3 rounded-[12px] border p-3.5 text-left transition',
                  wPublic ? 'border-[var(--high-border)] bg-[var(--high-bg)]/60' : 'border-[var(--border-soft)] bg-[var(--card)]',
                )}
              >
                <Globe size={18} className="mt-0.5 shrink-0 text-[var(--high-fg)]" />
                <div>
                  <div className="font-semibold text-[var(--ink)]">Public Share Link + Admin</div>
                  <div className="text-xs text-[var(--muted)]">Creates a live read-only public link you can share with clients, plus Admin can check it anytime.</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setWPublic(false)}
                className={cx(
                  'flex w-full cursor-pointer items-start gap-3 rounded-[12px] border p-3.5 text-left transition',
                  !wPublic ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)]/60' : 'border-[var(--border-soft)] bg-[var(--card)]',
                )}
              >
                <Lock size={18} className="mt-0.5 shrink-0 text-[var(--medium-fg)]" />
                <div>
                  <div className="font-semibold text-[var(--ink)]">Internal Team &amp; Admin Only</div>
                  <div className="text-xs text-[var(--muted)]">Visible inside Work Tracker only; you can turn on Public Share later in 1 click.</div>
                </div>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Column Modal */}
      <Modal
        open={Boolean(editingCol)}
        onClose={() => setEditingCol(null)}
        title="Edit Column"
        footer={
          editingCol && (
            <div className="flex items-center justify-between gap-2">
              <Button variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={() => deleteCol(editingCol.id)}>
                Delete Column
              </Button>
              <Button variant="success" size="sm" onClick={saveColEdit}>
                Save Column
              </Button>
            </div>
          )
        }
      >
        {editingCol && (
          <div className="space-y-4">
            <Field label="Column Name" required>
              <Input value={editingCol.name} onChange={(e) => setEditingCol({ ...editingCol, name: e.target.value })} />
            </Field>
            <Field label="Column Type">
              <Select
                value={editingCol.type}
                onChange={(e) => setEditingCol({ ...editingCol, type: e.target.value as SheetColType })}
              >
                <option value="text">Text</option>
                <option value="boolean">True / False Toggle</option>
                <option value="date">Date</option>
                <option value="link">URL / Link</option>
              </Select>
            </Field>
          </div>
        )}
      </Modal>

      {/* Add Column Modal */}
      <Modal
        open={addColOpen}
        onClose={() => setAddColOpen(false)}
        title="Add Column"
        footer={
          <Button variant="success" onClick={handleAddColumn}>
            Add Column
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Column Name" required>
            <Input value={newColName} onChange={(e) => setNewColName(e.target.value)} placeholder="e.g. Client Approved" />
          </Field>
          <Field label="Column Type">
            <Select value={newColType} onChange={(e) => setNewColType(e.target.value as SheetColType)}>
              <option value="boolean">True / False Toggle</option>
              <option value="text">Text</option>
              <option value="date">Date</option>
              <option value="link">URL / Link</option>
            </Select>
          </Field>
        </div>
      </Modal>
    </Page>
  )
}
