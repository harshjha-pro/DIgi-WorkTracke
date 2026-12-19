import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CalendarCheck2, CheckCircle2, Clock, History, Info as InfoIcon, ShieldCheck } from 'lucide-react'
import { Button, Card, Field, Info, Input, Page, Pill, Segmented, Select, Textarea, run, useStore } from '../../ui/kit'
import { applyLeave, currentUser } from '../../lib/actions'
import { addDays, fmtDate, fmtRange, isWeekend, range, today } from '../../lib/dates'
import { entriesOf, leaveDays, settings } from '../../lib/logic'
import type { LeaveRequest, LeaveType } from '../../lib/types'

export default function ApplyLeave() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [type, setType] = useState<LeaveType>('Full Day')
  const [start, setStart] = useState(today())
  const [end, setEnd] = useState(today())
  const [session, setSession] = useState<'AM' | 'PM'>('AM')
  const [reason, setReason] = useState<LeaveRequest['reason'] | ''>('')
  const [notes, setNotes] = useState('')
  const realEnd = type === 'Multiple Days' ? end : start
  const overlap = start && realEnd >= start ? entriesOf(u.id, start, realEnd) : []
  const overlapDays = [...new Set(overlap.map((e) => e.date))]
  const retroWindow = settings().retro_leave_days
  const min = addDays(today(), -retroWindow)
  const retro = start < today()

  const validRange = Boolean(start && realEnd >= start)
  const calendarDays = validRange ? range(start, realEnd).length : 0
  const requestedDays = !validRange ? 0 : type === 'Half Day' ? 0.5 : range(start, realEnd).filter((d) => !isWeekend(d)).length
  const year = today().slice(0, 4)
  const myLeaves = store.all('leaves').filter((l) => l.employee_id === u.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const approvedDaysYtd = myLeaves.filter((l) => l.status === 'Approved' && l.start_date.startsWith(year)).reduce((a, l) => a + leaveDays(l), 0)
  const pendingCount = myLeaves.filter((l) => l.status === 'Pending').length

  const submit = () => {
    if (!reason) return run(() => { throw new Error('Select a reason.') })
    const ok = run(() => applyLeave({ type, start_date: start, end_date: realEnd, session, reason, notes }), 'Leave request submitted')
    if (ok) nav('/leave/history', { replace: true })
  }

  return (
    <Page
      title="Apply for Leave"
      subtitle="Submit full-day, half-day, or multi-day time off for approval"
      back
      actions={
        <Button type="button" size="sm" variant="outline" icon={<History size={15} />} onClick={() => nav('/leave/history')}>
          Leave History
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Leave Form (8 cols) */}
        <div className="space-y-4 lg:col-span-8">
          <Card title="Leave Details" className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Leave Type" required className={type === 'Half Day' ? '' : 'md:col-span-2'}>
                <Segmented value={type} onChange={setType} options={['Full Day', 'Half Day', 'Multiple Days']} size="sm" />
              </Field>
              {type === 'Half Day' && (
                <Field label="Session" required>
                  <Segmented
                    value={session}
                    onChange={setSession}
                    options={[{ value: 'AM', label: 'Morning (AM)' }, { value: 'PM', label: 'Afternoon (PM)' }]}
                    size="sm"
                  />
                </Field>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Start Date" required>
                <Input
                  type="date"
                  value={start}
                  min={min}
                  onChange={(e) => {
                    setStart(e.target.value)
                    if (end < e.target.value) setEnd(e.target.value)
                  }}
                />
              </Field>
              {type === 'Multiple Days' ? (
                <Field label="End Date" required>
                  <Input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
                </Field>
              ) : (
                <Field label="Reason" required>
                  <Select value={reason} onChange={(e) => setReason(e.target.value as LeaveRequest['reason'])}>
                    <option value="">Select Reason</option>
                    {['Personal', 'Sick', 'Holiday', 'Other'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>

            {type === 'Multiple Days' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Reason" required>
                  <Select value={reason} onChange={(e) => setReason(e.target.value as LeaveRequest['reason'])}>
                    <option value="">Select Reason</option>
                    {['Personal', 'Sick', 'Holiday', 'Other'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </Select>
                </Field>
                <div className="flex items-end">
                  <div className="flex h-10 w-full items-center justify-between rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] px-3.5 text-sm">
                    <span className="text-[var(--muted)]">Selected Span</span>
                    <span className="font-mono-num font-semibold text-[var(--ink)]">
                      {calendarDays} calendar · {requestedDays} working day(s)
                    </span>
                  </div>
                </div>
              </div>
            )}

            <Field
              label={`Notes ${reason === 'Other' || retro ? '' : '(Optional)'}`}
              required={reason === 'Other' || retro}
              hint={`${notes.length}/250${retro ? ' · Retroactive requests need an explanatory note' : ''}`}
            >
              <Textarea
                rows={4}
                maxLength={250}
                placeholder="Share handoff notes, coverage plan, or context for your manager..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>

            {retro && (
              <Info tone="amber" icon={<Clock size={15} className="mt-0.5 shrink-0" />}>
                You selected a past date ({fmtDate(start, true)}). Please include an explanatory note for retroactive approval.
              </Info>
            )}

            {overlapDays.length > 0 && (
              <Info tone="amber" icon={<AlertTriangle size={15} className="mt-0.5 shrink-0" />}>
                You already logged work on {overlapDays.map((d) => fmtDate(d)).join(', ')}. You can still submit — this is just for your awareness.
              </Info>
            )}

            <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-soft)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" variant="outline" onClick={() => nav(-1)}>
                Cancel
              </Button>
              <Button type="button" variant="success" size="lg" icon={<CheckCircle2 size={16} />} onClick={submit}>
                Submit Leave Request
              </Button>
            </div>
          </Card>
        </div>

        {/* Right Summary & Policy Sidebar (4 cols) */}
        <div className="space-y-4 lg:col-span-4">
          <Card
            title={
              <span className="flex items-center gap-2">
                <CalendarCheck2 size={17} className="text-[var(--emerald)]" />
                <span>Leave Policy &amp; Summary</span>
              </span>
            }
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3">
                <div className="text-xs font-medium text-[var(--muted)]">This Request</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--ink)]">{requestedDays}d</div>
                <div className="text-xs text-[var(--muted)]">{calendarDays} calendar day(s)</div>
              </div>
              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3">
                <div className="text-xs font-medium text-[var(--muted)]">Taken ({year})</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--high-fg)]">{approvedDaysYtd}d</div>
                <div className="text-xs text-[var(--muted)]">{pendingCount} pending review</div>
              </div>
            </div>

            <div className="space-y-2.5 rounded-[12px] border border-[var(--border-soft)] bg-[var(--panel)] p-3.5 text-xs text-[var(--muted)]">
              <div className="flex items-start gap-2">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--brand-btn)]" />
                <span>
                  <b className="text-[var(--ink)]">Weekends excluded:</b> Working leave days automatically skip Saturdays &amp; Sundays.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Clock size={15} className="mt-0.5 shrink-0 text-[var(--orange-fg,var(--warn-fg))]" />
                <span>
                  <b className="text-[var(--ink)]">Retroactive window:</b> Up to <span className="font-mono-num font-semibold text-[var(--ink)]">{retroWindow}</span> days in the past (note required).
                </span>
              </div>
              <div className="flex items-start gap-2">
                <InfoIcon size={15} className="mt-0.5 shrink-0 text-[var(--high-fg)]" />
                <span>
                  <b className="text-[var(--ink)]">Reason “Other”:</b> Requires a brief explanatory note before submission.
                </span>
              </div>
            </div>
          </Card>

          <Card
            title="Recent Leave Requests"
            action={
              <Button type="button" size="sm" variant="outline" onClick={() => nav('/leave/history')}>
                View All
              </Button>
            }
          >
            {myLeaves.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No previous leave requests yet.</p>
            ) : (
              <div className="space-y-2.5">
                {myLeaves.slice(0, 4).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--ink)]">{fmtRange(l.start_date, l.end_date)}</div>
                      <div className="text-xs text-[var(--muted)]">
                        {l.type} · <span className="font-mono-num">{leaveDays(l)}d</span> · {l.reason}
                      </div>
                    </div>
                    <Pill>{l.status}</Pill>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </Page>
  )
}
