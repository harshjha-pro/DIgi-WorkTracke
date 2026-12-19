import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, UploadCloud, X, LifeBuoy, RotateCcw, Send, HelpCircle, ChevronDown, Search, Clock, ShieldCheck } from 'lucide-react'
import { Avatar, Button, Card, Empty, Field, Info, Input, Page, Pill, Select, Tabs, Textarea, cx, run, toast, useStore } from '../../ui/kit'
import { addTicketMessage, createTicket, currentUser, setTicketStatus } from '../../lib/actions'
import { fmtDate, fmtDateTime } from '../../lib/dates'
import { screenshotToDataUrl } from '../../lib/image'
import { TICKET_CATEGORIES, type TicketStatus } from '../../lib/types'

type StatusFilter = 'All' | TicketStatus

function statusChipStyle(s: TicketStatus) {
  if (s === 'Open') return 'border border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))]'
  if (s === 'In Progress') return 'bg-[var(--medium-bg)] text-[var(--medium-fg)]'
  if (s === 'Resolved') return 'bg-[var(--high-bg)] text-[var(--high-fg)]'
  return 'bg-[var(--tile)] text-[var(--muted)]'
}

export function TicketList() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [catFilter, setCatFilter] = useState('')
  const [q, setQ] = useState('')

  const allMine = store
    .all('tickets')
    .filter((t) => t.employee_id === u.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  const list = allMine.filter((t) => {
    if (statusFilter !== 'All' && t.status !== statusFilter) return false
    if (catFilter && t.category !== catFilter) return false
    if (q.trim() && !`${t.code} ${t.subject} ${t.category}`.toLowerCase().includes(q.toLowerCase())) return false
    return true
  })

  const counts = {
    All: allMine.length,
    Open: allMine.filter((t) => t.status === 'Open').length,
    'In Progress': allMine.filter((t) => t.status === 'In Progress').length,
    Resolved: allMine.filter((t) => t.status === 'Resolved').length,
    Closed: allMine.filter((t) => t.status === 'Closed').length,
  }

  const filterPillCls = (f: StatusFilter, active: boolean) => {
    if (!active) return 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--tile)] hover:border-[var(--border-hover)]'
    if (f === 'Open') return 'border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))] font-semibold'
    if (f === 'In Progress') return 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)] font-semibold'
    if (f === 'Resolved') return 'border-[var(--emerald)]/40 bg-[var(--high-bg)] text-[var(--high-fg)] font-semibold'
    if (f === 'Closed') return 'border-[var(--border-hover)] bg-[var(--tile)] text-[var(--ink)] font-semibold'
    return 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] font-semibold'
  }

  return (
    <Page
      title="Helpdesk Tickets"
      subtitle="Track your support requests, replies, and self-service guides"
      actions={
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" icon={<HelpCircle size={15} />} onClick={() => nav('/faq')}>
            FAQs
          </Button>
          <Button type="button" size="sm" variant="primary" icon={<Plus size={15} />} onClick={() => nav('/helpdesk/new')}>
            New Ticket
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* FAQ Quick-Access Banner */}
        <button
          type="button"
          onClick={() => nav('/faq')}
          className="flex w-full items-center gap-3 rounded-[16px] border border-[var(--brand-btn)]/25 bg-[var(--medium-bg)] px-4 py-3.5 text-left transition hover:border-[var(--brand-btn)]/45"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--card)] text-[var(--medium-fg)] shadow-xs">
            <HelpCircle size={20} />
          </div>
          <span className="min-w-0 flex-1">
            <b className="block text-sm font-semibold text-[var(--ink)]">Frequently Asked Questions</b>
            <span className="block text-xs text-[var(--muted)]">Browse instant answers for timesheets, locked weeks, and leave before opening a ticket</span>
          </span>
          <span className="hidden rounded-[10px] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--medium-fg)] sm:inline-flex">
            Browse FAQs
          </span>
        </button>

        {/* Filter Bar */}
        <Card className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter tickets by status">
            {(['All', 'Open', 'In Progress', 'Resolved', 'Closed'] as StatusFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={statusFilter === f}
                onClick={() => setStatusFilter(f)}
                className={cx('inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-xs transition', filterPillCls(f, statusFilter === f))}
              >
                <span>{f}</span>
                <span className="font-mono-num opacity-80">({counts[f]})</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1 sm:w-56">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                aria-label="Search tickets"
                className="pl-9"
                placeholder="Search #code or subject..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <Select
              aria-label="Filter tickets by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="w-full shrink-0 sm:w-44"
            >
              <option value="">All Categories</option>
              {TICKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
        </Card>

        {/* 2-Column Ticket Grid */}
        {list.length === 0 ? (
          <Card>
            <Empty
              title={allMine.length === 0 ? 'No tickets raised yet' : 'No matching tickets'}
              text={
                allMine.length === 0
                  ? 'Stuck on an error or not sure how to do something? Raise a ticket.'
                  : 'Try selecting a different status filter or clearing your search.'
              }
              icon={<LifeBuoy size={24} />}
              action={
                allMine.length === 0 ? (
                  <Button type="button" size="sm" onClick={() => nav('/helpdesk/new')}>
                    Raise a ticket
                  </Button>
                ) : (
                  <Button type="button" size="sm" variant="outline" onClick={() => { setStatusFilter('All'); setCatFilter(''); setQ('') }}>
                    Reset Filters
                  </Button>
                )
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {list.map((t) => (
              <Card key={t.id} className="flex flex-col justify-between gap-3 transition hover:border-[var(--border-hover)]">
                <button
                  type="button"
                  onClick={() => nav(`/helpdesk/${t.id}`)}
                  className="min-w-0 text-left focus-visible:outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono-num text-xs font-semibold text-[var(--muted)]">
                        #{t.code} · {t.category}
                      </div>
                      <h3 className="mt-1 truncate text-[15px] font-semibold text-[var(--ink)]">{t.subject}</h3>
                    </div>
                    <span className={cx('inline-flex h-7 shrink-0 items-center rounded-[10px] px-2.5 text-xs font-semibold', statusChipStyle(t.status))}>
                      {t.status}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-[var(--muted)]">{t.description}</p>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3">
                  <span className="text-xs text-[var(--muted)]">
                    Created {fmtDate(t.created_at.slice(0, 10), true)}
                  </span>
                  <div className="flex items-center gap-2">
                    {t.status === 'Resolved' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="warning"
                        icon={<RotateCcw size={13} />}
                        onClick={() => run(() => setTicketStatus(t.id, 'Open'), 'Ticket reopened')}
                      >
                        Reopen
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="outline" onClick={() => nav(`/helpdesk/${t.id}`)}>
                      View Thread
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Page>
  )
}

export function NewTicket() {
  const store = useStore()
  const nav = useNavigate()
  const [category, setCategory] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [shot, setShot] = useState<string | null>(null)
  const [fileErr, setFileErr] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)

  const faqs = store.all('faqs').slice(0, 3)

  const onFile = async (f: File | undefined) => {
    if (!f) return
    setFileErr(null)
    try {
      setShot(await screenshotToDataUrl(f))
    } catch (e) {
      setFileErr((e as Error).message)
      setShot(null)
    }
  }
  const submit = () => {
    if (!category) return toast('Select a category.', 'err')
    if (fileErr) return toast(fileErr, 'err')
    let id = ''
    const ok = run(() => {
      id = createTicket({ category, subject, description, screenshot: shot }).id
    }, 'Ticket submitted')
    if (ok) nav(`/helpdesk/${id}`, { replace: true })
  }

  return (
    <Page title="New Ticket" subtitle="Describe your issue and our support team will help you" back>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 8 cols: Ticket Form */}
        <div className="lg:col-span-8">
          <Card title="Ticket Details" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Category" required>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Select category</option>
                  {TICKET_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Subject" required hint={`${subject.length}/100`}>
                <Input maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Short summary" />
              </Field>
            </div>

            {category === 'Data correction' && (
              <Info>
                For a specific locked entry, use <b>Calendar → day → Request Correction</b> — it&apos;s faster and applies the fix directly. You can still raise a ticket.
              </Info>
            )}

            <Field label="Description" required hint={`${description.length}/1000`}>
              <Textarea rows={5} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What happened? What did you expect?" />
            </Field>

            <Field label="Attach Screenshot (Optional)" error={fileErr} asGroup>
              <input ref={ref} type="file" accept="image/png,image/jpeg" className="hidden" aria-label="Attach screenshot file" onChange={(e) => void onFile(e.target.files?.[0])} />
              {shot ? (
                <div className="relative">
                  <img src={shot} alt="Screenshot" className="max-h-56 w-full rounded-[12px] border border-[var(--border-soft)] object-contain bg-[var(--tile)]" />
                  <button
                    type="button"
                    onClick={() => setShot(null)}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] shadow-xs hover:bg-[var(--tile)]"
                    aria-label="Remove screenshot"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => ref.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    void onFile(e.dataTransfer.files[0])
                  }}
                  className="flex w-full flex-col items-center gap-1.5 rounded-[12px] border-2 border-dashed border-[var(--border-soft)] bg-[var(--tile)] py-6 text-sm text-[var(--muted)] transition hover:border-[var(--brand-btn)] hover:text-[var(--ink)]"
                >
                  <UploadCloud size={24} className="text-[var(--brand-btn)]" />
                  <span>Drag &amp; drop or click to upload</span>
                  <span className="text-xs">(PNG, JPG up to 5MB)</span>
                </button>
              )}
            </Field>

            <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-soft)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" variant="outline" onClick={() => nav(-1)}>
                Cancel
              </Button>
              <Button type="button" variant="success" size="lg" icon={<Send size={15} />} onClick={submit}>
                Submit Ticket
              </Button>
            </div>
          </Card>
        </div>

        {/* Right 4 cols: SLA & Quick FAQ Suggestions */}
        <div className="space-y-4 lg:col-span-4">
          <Card
            title={
              <span className="flex items-center gap-2">
                <Clock size={17} className="text-[var(--brand-btn)]" />
                <span>Support SLA &amp; Tips</span>
              </span>
            }
            className="space-y-3 text-xs text-[var(--muted)]"
          >
            <div className="flex items-start gap-2 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[var(--emerald)]" />
              <span>
                <b className="text-[var(--ink)]">Standard response:</b> Within 1 business day during working hours.
              </span>
            </div>
            <p>Include the project code, exact date, or a screenshot so Admin can diagnose the issue on the first reply.</p>
          </Card>

          <Card
            title="Quick FAQs"
            action={
              <Button type="button" size="sm" variant="outline" onClick={() => nav('/faq')}>
                All FAQs
              </Button>
            }
            className="space-y-2.5"
          >
            {faqs.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">Browse self-service guides in FAQs.</p>
            ) : (
              faqs.map((f) => (
                <div key={f.id} className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3 text-xs">
                  <div className="font-semibold text-[var(--ink)]">{f.question}</div>
                  <div className="mt-1 line-clamp-2 text-[var(--muted)]">{f.answer}</div>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>
    </Page>
  )
}

export function TicketDetail() {
  const store = useStore()
  const u = currentUser()!
  const { id } = useParams()
  const nav = useNavigate()
  const t = store.get('tickets', id)
  const [reply, setReply] = useState('')
  if (!t || t.employee_id !== u.id) {
    return (
      <Page title="Ticket" back>
        <Empty title="Ticket not found" />
      </Page>
    )
  }
  const msgs = store
    .all('ticket_messages')
    .filter((m) => m.ticket_id === t.id && !m.internal)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  const send = () => {
    if (run(() => addTicketMessage(t.id, reply))) setReply('')
  }

  return (
    <Page title={`Ticket #${t.code}`} subtitle={t.subject} back="/helpdesk">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 8 cols: Issue + Conversation */}
        <div className="space-y-4 lg:col-span-8">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-mono-num text-xs font-semibold text-[var(--muted)]">#{t.code} · {t.category}</div>
                <h2 className="mt-0.5 text-lg font-semibold text-[var(--ink)]">{t.subject}</h2>
              </div>
              <span className={cx('inline-flex h-7 items-center rounded-[10px] px-2.5 text-xs font-semibold', statusChipStyle(t.status))}>
                {t.status}
              </span>
            </div>
            <p className="mt-3 whitespace-pre-wrap rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5 text-sm text-[var(--ink)]">
              {t.description}
            </p>
            {t.screenshot && (
              <img
                src={t.screenshot}
                alt="Screenshot"
                className="mt-3 max-h-72 w-full rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] object-contain"
              />
            )}
          </Card>

          <Card title="Conversation" className="space-y-4">
            {msgs.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No responses yet. The support team will reply here.</p>
            ) : (
              <div className="space-y-3">
                {msgs.map((m) => (
                  <div key={m.id} className={cx('flex gap-2.5', m.author_id === u.id && 'flex-row-reverse')}>
                    <Avatar name={m.author_role === 'admin' ? 'Support Team' : m.author_name} size={32} />
                    <div
                      className={cx(
                        'max-w-[82%] rounded-[16px] px-3.5 py-2.5 text-sm',
                        m.author_id === u.id
                          ? 'bg-[var(--ink-soft)] text-[var(--ink-on-action)]'
                          : 'border border-[var(--border-soft)] bg-[var(--tile)] text-[var(--ink)]',
                      )}
                    >
                      <div className={cx('text-xs font-medium', m.author_id === u.id ? 'opacity-80' : 'text-[var(--muted)]')}>
                        {m.author_role === 'admin' ? 'Support Team' : 'You'} · {fmtDateTime(m.created_at)}
                      </div>
                      <div className="mt-0.5 whitespace-pre-wrap">{m.body}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {t.status === 'Closed' ? (
              <Info>
                This ticket is closed. If the issue comes back, please{' '}
                <button type="button" className="font-semibold underline" onClick={() => nav('/helpdesk/new')}>
                  raise a new ticket
                </button>
                .
              </Info>
            ) : (
              <div className="flex flex-col gap-2 border-t border-[var(--border-soft)] pt-3 sm:flex-row">
                <Input
                  aria-label="Add a reply"
                  placeholder="Add a reply..."
                  maxLength={500}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && send()}
                />
                <Button type="button" variant="primary" onClick={send} disabled={!reply.trim()} icon={<Send size={14} />}>
                  Reply
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Right 4 cols: Metadata & Actions Sidebar */}
        <div className="space-y-4 lg:col-span-4">
          <Card title="Ticket Metadata" className="space-y-3">
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2">
                <dt className="text-xs text-[var(--muted)]">Status</dt>
                <dd>
                  <span className={cx('inline-flex h-7 items-center rounded-[10px] px-2.5 text-xs font-semibold', statusChipStyle(t.status))}>
                    {t.status}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2">
                <dt className="text-xs text-[var(--muted)]">Priority</dt>
                <dd><Pill>{t.priority}</Pill></dd>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2">
                <dt className="text-xs text-[var(--muted)]">Category</dt>
                <dd className="text-xs font-semibold text-[var(--ink)]">{t.category}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2">
                <dt className="text-xs text-[var(--muted)]">Created</dt>
                <dd className="text-xs text-[var(--ink)]">{fmtDateTime(t.created_at)}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2">
                <dt className="text-xs text-[var(--muted)]">Updated</dt>
                <dd className="text-xs text-[var(--ink)]">{fmtDateTime(t.updated_at)}</dd>
              </div>
              {t.resolved_at && (
                <div className="flex items-center justify-between">
                  <dt className="text-xs text-[var(--muted)]">Resolved</dt>
                  <dd className="text-xs text-[var(--high-fg)]">{fmtDateTime(t.resolved_at)}</dd>
                </div>
              )}
            </dl>

            <div className="space-y-2 pt-2">
              {t.status === 'Resolved' && (
                <Button
                  type="button"
                  variant="warning"
                  block
                  icon={<RotateCcw size={15} />}
                  onClick={() => run(() => setTicketStatus(t.id, 'Open'), 'Ticket reopened')}
                >
                  Reopen Ticket
                </Button>
              )}
              <Button type="button" variant="outline" block onClick={() => nav('/helpdesk')}>
                Back to All Tickets
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  )
}

export function FaqView() {
  const store = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [open, setOpen] = useState<string | null>(null)
  const cats = ['All', ...new Set(store.all('faqs').map((f) => f.category))]
  const list = store.all('faqs').filter((f) => (cat === 'All' || f.category === cat) && (f.question + f.answer).toLowerCase().includes(q.toLowerCase()))

  return (
    <Page
      title="FAQs"
      subtitle="Self-service answers to common questions"
      back
      actions={
        <Button type="button" size="sm" variant="primary" icon={<Plus size={15} />} onClick={() => nav('/helpdesk/new')}>
          New Ticket
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <Input aria-label="Search FAQs" className="pl-9" placeholder="Search FAQs..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Tabs value={cat} onChange={setCat} tabs={cats.map((c) => ({ value: c, label: c }))} />
          <Card pad={false}>
            {list.length === 0 ? (
              <Empty
                title="No FAQs found"
                action={
                  <Button type="button" size="sm" onClick={() => nav('/helpdesk/new')}>
                    Raise a ticket
                  </Button>
                }
              />
            ) : (
              list.map((f) => (
                <div key={f.id} className="border-b border-[var(--border-soft)] last:border-0">
                  <button
                    type="button"
                    aria-expanded={open === f.id}
                    onClick={() => setOpen(open === f.id ? null : f.id)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-semibold text-[var(--ink)] transition hover:bg-[var(--tile)]/50"
                  >
                    <span className="flex-1">{f.question}</span>
                    <ChevronDown size={16} className={cx('text-[var(--muted)] transition', open === f.id && 'rotate-180')} />
                  </button>
                  {open === f.id && <p className="whitespace-pre-wrap px-4 pb-4 text-sm text-[var(--muted)]">{f.answer}</p>}
                </div>
              ))
            )}
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-4">
          <Card title="Still need help?" className="space-y-3">
            <p className="text-sm text-[var(--muted)]">
              Can&apos;t find the answer you need? Open a support ticket and attach a screenshot for faster resolution.
            </p>
            <Button type="button" variant="primary" block icon={<Plus size={15} />} onClick={() => nav('/helpdesk/new')}>
              Raise Support Ticket
            </Button>
            <Button type="button" variant="outline" block onClick={() => nav('/helpdesk')}>
              View My Tickets
            </Button>
          </Card>
        </div>
      </div>
    </Page>
  )
}
