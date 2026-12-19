import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarRange, CheckCircle2, Download, FileSpreadsheet, FileText, Info as InfoIcon } from 'lucide-react'
import { Button, Card, Field, Info, Input, Page, Segmented, cx, useStore } from '../../ui/kit'
import { currentUser } from '../../lib/actions'
import { addDays, fmtDate, monthStart, today, weekStart } from '../../lib/dates'
import { entriesOf, fmtH, projectLabel, sumH } from '../../lib/logic'
import { exportCsv, exportPdf, type Col } from '../../lib/export'
import type { WorkEntry } from '../../lib/types'

export const ENTRY_COLS: Col<WorkEntry>[] = [
  { header: 'Date', value: (e) => e.date },
  { header: 'Project', value: (e) => projectLabel(e) },
  { header: 'Stage', value: (e) => e.stage ?? 'Internal' },
  { header: 'Hours', value: (e) => e.hours },
  { header: 'Location', value: (e) => e.location },
  { header: 'Description', value: (e) => e.description },
  { header: 'Deliverable', value: (e) => e.deliverable },
]

export default function DataExport() {
  useStore()
  const u = currentUser()!
  const [sp] = useSearchParams()
  const t = today()
  const [from, setFrom] = useState(
    sp.get('from') && sp.get('from')! > u.join_date ? sp.get('from')! : monthStart(t) < u.join_date ? u.join_date : monthStart(t),
  )
  const [to, setTo] = useState(sp.get('to') ?? t)
  const [format, setFormat] = useState<'CSV' | 'PDF'>('CSV')
  const rows = entriesOf(u.id, from, to).sort((a, b) => a.date.localeCompare(b.date))
  const invalid = from > to || from < u.join_date

  const totalHours = sumH(rows)
  const uniqueProjects = new Set(rows.map((r) => (r.project_id ? r.project_id : r.category ?? 'Internal'))).size
  const uniqueDays = new Set(rows.map((r) => r.date)).size

  const clampFrom = (d: string) => (d < u.join_date ? u.join_date : d)
  const applyPreset = (start: string, end: string) => {
    const f = clampFrom(start)
    setFrom(f)
    setTo(end < f ? f : end)
  }

  const baseName = `work-${u.code}-${from}_to_${to}`
  const exportAs = (fmt: 'CSV' | 'PDF') => {
    setFormat(fmt)
    if (fmt === 'CSV') exportCsv(baseName, ENTRY_COLS, rows)
    else exportPdf(baseName, `Work log — ${u.name} (${u.code})`, `${fmtDate(from, true)} – ${fmtDate(to, true)} · ${fmtH(totalHours)} logged`, ENTRY_COLS, rows)
  }
  const go = () => exportAs(format)

  const presets = [
    { label: 'This Week', f: clampFrom(weekStart(t)), t },
    { label: 'This Month', f: clampFrom(monthStart(t)), t },
    { label: 'Last 30 Days', f: clampFrom(addDays(t, -29)), t },
    { label: 'All Since Join', f: u.join_date, t },
  ]

  return (
    <Page title="Data Export" subtitle="Filter your personal work logs and download ready-to-share CSV or PDF reports" back>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 7 cols: Filters + Preview */}
        <div className="space-y-4 lg:col-span-7">
          <Card
            title={
              <span className="flex items-center gap-2">
                <CalendarRange size={17} className="text-[var(--brand-btn)]" />
                <span>Date Range &amp; Quick Presets</span>
              </span>
            }
            className="space-y-4"
          >
            <div className="flex flex-wrap gap-2" role="group" aria-label="Quick date range presets">
              {presets.map((p) => {
                const active = from === p.f && to === p.t
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(p.f, p.t)}
                    className={cx(
                      'inline-flex h-9 items-center rounded-[10px] border px-3 text-xs font-medium transition',
                      active
                        ? 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] font-semibold'
                        : 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                    )}
                  >
                    {p.label}
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="From" required>
                <Input type="date" value={from} min={u.join_date} max={to} onChange={(e) => setFrom(e.target.value)} />
              </Field>
              <Field label="To" required>
                <Input type="date" value={to} min={from} max={t} onChange={(e) => setTo(e.target.value)} />
              </Field>
            </div>

            {from < u.join_date && (
              <Info tone="red">The range can&apos;t start before your join date ({fmtDate(u.join_date, true)}).</Info>
            )}
            {from > to && (
              <Info tone="red">The start date must be on or before the end date.</Info>
            )}
          </Card>

          <Card
            title={`Preview (Your Data Only) · ${rows.length} entries · ${fmtH(totalHours)}`}
            pad={false}
          >
            <div className="grid grid-cols-3 gap-2 border-b border-[var(--border-soft)] bg-[var(--tile)]/60 px-4 py-3 text-xs">
              <div>
                <span className="text-[var(--muted)]">Entries:</span>{' '}
                <b className="font-mono-num text-[var(--ink)]">{rows.length}</b>
              </div>
              <div>
                <span className="text-[var(--muted)]">Total Hours:</span>{' '}
                <b className="font-mono-num text-[var(--ink)]">{fmtH(totalHours)}</b>
              </div>
              <div className="text-right">
                <span className="text-[var(--muted)]">Projects / Days:</span>{' '}
                <b className="font-mono-num text-[var(--ink)]">
                  {uniqueProjects} / {uniqueDays}d
                </b>
              </div>
            </div>

            <div className="scroll-thin max-h-96 overflow-auto">
              <table className="w-full min-w-[540px] text-xs">
                <thead className="sticky top-0 border-b border-[var(--border-soft)] bg-[var(--tile)] text-[var(--muted)]">
                  <tr>
                    {['Date', 'Project', 'Stage', 'Hours', 'Location'].map((h) => (
                      <th key={h} className="px-4 py-2.5 text-left font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 50).map((e) => (
                    <tr key={e.id} className="border-t border-[var(--border-soft)] hover:bg-[var(--tile)]/40">
                      <td className="whitespace-nowrap px-4 py-2.5 text-[var(--ink)]">{fmtDate(e.date)}</td>
                      <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                        {e.project_id ? projectLabel(e).split(' — ')[0] : e.category}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--muted)]">{e.stage ?? '—'}</td>
                      <td className="font-mono-num px-4 py-2.5 font-semibold text-[var(--ink)]">{fmtH(e.hours)}</td>
                      <td className="px-4 py-2.5 text-[var(--muted)]">{e.location}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && (
                <p className="p-6 text-center text-sm text-[var(--muted)]">No data in the selected range.</p>
              )}
              {rows.length > 50 && (
                <div className="border-t border-[var(--border-soft)] bg-[var(--tile)]/40 px-4 py-2 text-xs text-[var(--muted)]">
                  Showing first 50 entries in preview — all <span className="font-mono-num font-semibold">{rows.length}</span> rows will be exported.
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right 5 cols: Export Format & Multi-color Download Buttons */}
        <div className="space-y-4 lg:col-span-5">
          <Card title="Export Options & Download" className="space-y-4">
            <Field label="Default Format" required asGroup>
              <Segmented value={format} onChange={setFormat} options={['CSV', 'PDF']} size="sm" />
            </Field>

            <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Date Window</span>
                <span className="font-medium text-[var(--ink)]">
                  {fmtDate(from, true)} – {fmtDate(to, true)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Rows Ready</span>
                <span className="font-mono-num font-semibold text-[var(--ink)]">{rows.length} entries</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Logged Total</span>
                <span className="font-mono-num font-semibold text-[var(--high-fg)]">{fmtH(totalHours)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">Filename</span>
                <span className="truncate font-mono-num text-[var(--ink)]">
                  {baseName}.{format.toLowerCase()}
                </span>
              </div>
            </div>

            {rows.length === 0 && !invalid && (
              <Info tone="amber">There&apos;s nothing to export for this range — choose a range with logged work.</Info>
            )}

            <div className="space-y-2.5 pt-1">
              <Button
                type="button"
                variant="success"
                size="lg"
                block
                icon={<FileSpreadsheet size={17} />}
                disabled={!rows.length || invalid}
                onClick={() => exportAs('CSV')}
              >
                Download CSV Spreadsheet
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                block
                icon={<FileText size={17} />}
                disabled={!rows.length || invalid}
                onClick={() => exportAs('PDF')}
              >
                Download PDF Report
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                block
                icon={<Download size={15} />}
                disabled={!rows.length || invalid}
                onClick={go}
              >
                Export Selected ({format})
              </Button>
            </div>
          </Card>

          <Card title="Included Columns & Privacy" className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              {ENTRY_COLS.map((c) => (
                <div key={c.header} className="flex items-center gap-1.5 rounded-[8px] bg-[var(--tile)] px-2.5 py-1.5 text-[var(--ink)]">
                  <CheckCircle2 size={13} className="shrink-0 text-[var(--emerald)]" />
                  <span>{c.header}</span>
                </div>
              ))}
            </div>
            <Info icon={<InfoIcon size={15} className="mt-0.5 shrink-0" />}>
              Only your personal work data is exported. Team-wide exports remain restricted to Admin.
            </Info>
          </Card>
        </div>
      </div>
    </Page>
  )
}
