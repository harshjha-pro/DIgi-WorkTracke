import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CalendarDays, ChevronDown, Plus, Search, XCircle } from 'lucide-react'
import { Button, Card, Confirm, Empty, Input, Page, Select, cx, run, useStore } from '../../ui/kit'
import { cancelLeave, currentUser } from '../../lib/actions'
import { addMonths, fmtDate, fmtDateTime, fmtRange, today } from '../../lib/dates'
import { leaveDays } from '../../lib/logic'
import type { LeaveStatus } from '../../lib/types'

type StatusFilter = 'All' | LeaveStatus

export default function LeaveHistory() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [months, setMonths] = useState('6')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [cancel, setCancel] = useState<string | null>(null)

  const from = months === 'all' ? '0000' : addMonths(today(), -Number(months))
  const inWindow = store
    .all('leaves')
    .filter((l) => l.employee_id === u.id && (l.end_date >= from || l.status === 'Pending'))
    .sort((a, b) => b.start_date.localeCompare(a.start_date))

  const list = inWindow.filter((l) => {
    if (statusFilter !== 'All' && l.status !== statusFilter) return false
    if (!q.trim()) return true
    const hay = `${l.reason} ${l.type} ${l.notes} ${fmtRange(l.start_date, l.end_date)} ${l.status}`.toLowerCase()
    return hay.includes(q.toLowerCase())
  })

  const year = today().slice(0, 4)
  const taken = store
    .all('leaves')
    .filter((l) => l.employee_id === u.id && l.status === 'Approved' && l.start_date.startsWith(year))
    .reduce((a, l) => a + leaveDays(l), 0)

  const counts = {
    All: inWindow.length,
    Pending: inWindow.filter((l) => l.status === 'Pending').length,
    Approved: inWindow.filter((l) => l.status === 'Approved').length,
    Rejected: inWindow.filter((l) => l.status === 'Rejected').length,
  }

  const pillClasses = (f: StatusFilter, active: boolean) => {
    if (!active) return 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--tile)] hover:border-[var(--border-hover)]'
    if (f === 'Pending') return 'border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))] font-semibold'
    if (f === 'Approved') return 'border-[var(--emerald)]/40 bg-[var(--high-bg)] text-[var(--high-fg)] font-semibold'
    if (f === 'Rejected') return 'border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)] font-semibold'
    return 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] font-semibold'
  }

  return (
    <Page
      title="Leave History"
      subtitle="Track pending approvals, past leave requests, and annual balance usage"
      back
      actions={
        <Button type="button" size="sm" variant="primary" icon={<Plus size={15} />} onClick={() => nav('/leave/apply')}>
          Apply for Leave
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Top Summary Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Approved in {year}</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--high-fg)]">{taken} day(s)</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Pending Review</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--orange-fg,var(--warn-fg))]">{counts.Pending}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Approved Requests</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--ink)]">{counts.Approved}</div>
          </div>
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
            <div className="text-xs font-medium text-[var(--muted)]">Rejected Requests</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--low-fg)]">{counts.Rejected}</div>
          </div>
        </div>

        {/* Filter Bar */}
        <Card className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter leave requests by status">
            {(['All', 'Pending', 'Approved', 'Rejected'] as StatusFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={statusFilter === f}
                onClick={() => setStatusFilter(f)}
                className={cx('inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-xs transition', pillClasses(f, statusFilter === f))}
              >
                <span>{f}</span>
                <span className="font-mono-num opacity-80">({counts[f]})</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1 sm:w-60">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                aria-label="Search leave requests"
                className="pl-9"
                placeholder="Search reason, notes, date..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <Select
              aria-label="Filter leave timeframe"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              className="w-full shrink-0 sm:w-44"
            >
              <option value="6">Last 6 Months</option>
              <option value="12">Last 12 Months</option>
              <option value="all">All time</option>
            </Select>
          </div>
        </Card>

        {/* Responsive 2-Column Request Cards */}
        {list.length === 0 ? (
          <Card>
            <Empty
              title={inWindow.length === 0 ? 'No leave history yet' : 'No matching leave requests'}
              text={inWindow.length === 0 ? 'Requests you submit will appear here.' : 'Try switching the status filter or clearing your search.'}
              icon={<CalendarDays size={24} />}
              action={
                inWindow.length === 0 ? (
                  <Button type="button" size="sm" icon={<Plus size={14} />} onClick={() => nav('/leave/apply')}>
                    Apply for Leave
                  </Button>
                ) : (
                  <Button type="button" size="sm" variant="outline" onClick={() => { setStatusFilter('All'); setQ('') }}>
                    Reset Filters
                  </Button>
                )
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {list.map((l) => {
              const isOpen = open === l.id
              const badgeCls =
                l.status === 'Pending'
                  ? 'border border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))]'
                  : l.status === 'Approved'
                    ? 'bg-[var(--high-bg)] text-[var(--high-fg)]'
                    : 'border border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)]'

              return (
                <Card key={l.id} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[15px] font-semibold text-[var(--ink)]">{fmtRange(l.start_date, l.end_date)}</div>
                        <div className="mt-0.5 text-xs text-[var(--muted)]">
                          {l.type}
                          {l.session ? ` (${l.session})` : ''} · {l.reason} ·{' '}
                          <span className="font-mono-num font-semibold text-[var(--ink)]">{leaveDays(l)} day(s)</span>
                        </div>
                      </div>
                      <span className={cx('inline-flex h-7 shrink-0 items-center rounded-[10px] px-2.5 text-xs font-semibold', badgeCls)}>
                        {l.status}
                      </span>
                    </div>

                    {l.status === 'Rejected' && l.admin_comment && (
                      <div className="mt-3 flex items-start gap-2 rounded-[12px] border border-[var(--low-border)] bg-[var(--low-bg)] px-3 py-2 text-xs text-[var(--low-fg)]">
                        <AlertCircle size={14} className="mt-0.5 shrink-0" />
                        <div>
                          <b>Admin Comment:</b> {l.admin_comment}
                        </div>
                      </div>
                    )}

                    {isOpen && (
                      <div className="mt-3 space-y-1.5 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3 text-xs">
                        <div>
                          <span className="text-[var(--muted)]">Working Days:</span>{' '}
                          <span className="font-mono-num font-semibold text-[var(--ink)]">{leaveDays(l)}</span>
                        </div>
                        <div>
                          <span className="text-[var(--muted)]">Notes:</span> <span className="text-[var(--ink)]">{l.notes || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[var(--muted)]">Submitted on:</span>{' '}
                          <span className="text-[var(--ink)]">{fmtDateTime(l.created_at)}</span>
                        </div>
                        {l.decided_at && (
                          <div>
                            <span className="text-[var(--muted)]">Decided on:</span>{' '}
                            <span className="text-[var(--ink)]">{fmtDate(l.decided_at.slice(0, 10), true)}</span>
                          </div>
                        )}
                        {l.admin_comment && l.status !== 'Rejected' && (
                          <div>
                            <span className="text-[var(--muted)]">Admin comment:</span>{' '}
                            <span className="text-[var(--ink)]">{l.admin_comment}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? null : l.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--border-soft)] bg-[var(--panel)] px-3 text-xs font-medium text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
                    >
                      <span>{isOpen ? 'Hide Details' : 'View Details'}</span>
                      <ChevronDown size={14} className={cx('transition', isOpen && 'rotate-180')} />
                    </button>

                    {l.status === 'Pending' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        icon={<XCircle size={14} />}
                        onClick={() => setCancel(l.id)}
                      >
                        Cancel Request
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      <Confirm
        open={!!cancel}
        title="Cancel this request?"
        text="The pending request will be withdrawn."
        danger
        confirmLabel="Withdraw"
        onClose={() => setCancel(null)}
        onConfirm={() => {
          run(() => cancelLeave(cancel!), 'Request withdrawn')
          setCancel(null)
        }}
      />
    </Page>
  )
}
