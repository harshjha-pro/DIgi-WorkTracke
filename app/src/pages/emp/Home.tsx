import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle, CheckCircle2, ChevronRight, Clock, ExternalLink, FileEdit,
  FolderOpen, Hourglass, LifeBuoy, ListChecks, Pencil, Plane, Plus, Radio, Table2, Trophy,
} from 'lucide-react'
import { Button, Card, Field, Info, Input, Pill, Segmented, Select, Stat, cx, run, useStore } from '../../ui/kit'
import { WeekPanel } from './WeekView'
import { currentUser, saveCheckIn } from '../../lib/actions'
import { addDays, DOW_LONG, dow, fmtDate, fmtLongDay, timeAgo, today, weekStart } from '../../lib/dates'
import {
  assignedProjects, checkInOn, entriesOf, entriesOn, fmtH, greeting, isWeekLocked,
  missingDays, projectLabel, settings, sumH, templateStages,
} from '../../lib/logic'
import type { Location } from '../../lib/types'

export default function EmpHome() {
  const nav = useNavigate()
  const store = useStore()
  const u = currentUser()!
  const t = today()
  const ws = weekStart(t)
  const s = settings()
  const first = u.name.split(' ')[0]

  const todays = entriesOn(u.id, t)
  const weekEntries = entriesOf(u.id, ws, addDays(ws, 6))
  const assigned = assignedProjects(u.id)
  const existingCi = checkInOn(u.id, t)

  const [editingCi, setEditingCi] = useState(!existingCi)
  const [ciProj, setCiProj] = useState(existingCi?.project_id ?? assigned[0]?.id ?? '')
  const [ciStage, setCiStage] = useState(existingCi?.stage ?? '')
  const [ciMode, setCiMode] = useState<Location>(existingCi?.mode ?? u.default_location)
  const [ciFocus, setCiFocus] = useState(existingCi?.focus ?? '')
  const [ciBlocker, setCiBlocker] = useState(existingCi?.blocker ?? '')

  useEffect(() => {
    if (existingCi) {
      setCiProj(existingCi.project_id ?? '')
      setCiStage(existingCi.stage ?? '')
      setCiMode(existingCi.mode)
      setCiFocus(existingCi.focus)
      setCiBlocker(existingCi.blocker)
    }
  }, [existingCi?.updated_at])

  const selectedProject = assigned.find((p) => p.id === ciProj)
  const stageList = templateStages(selectedProject).map((x) => x.name)

  const activeStage = ciStage && stageList.includes(ciStage) ? ciStage : stageList[0] ?? ''

  const projects = new Set(weekEntries.filter((e) => e.project_id).map((e) => e.project_id)).size
  const stagesDone = weekEntries.filter((e) => e.stage_completed).length
  const applause = store.all('applause').filter((a) => a.employee_id === u.id).sort((a, b) => b.created_at.localeCompare(a.created_at))

  const daysWithWork = new Set(weekEntries.map((e) => e.date)).size
  const avg = daysWithWork ? sumH(weekEntries) / daysWithWork : 0
  const from = isWeekLocked(addDays(ws, -7)) ? ws : addDays(ws, -7)
  const missing = missingDays(u, from)

  const links = [
    {
      label: "Today's Work",
      hint: 'Review or edit daily entries',
      icon: <ListChecks size={17} />,
      iconCls: 'border border-[var(--brand-btn)]/20 bg-[var(--medium-bg)] text-[var(--medium-fg)]',
      to: `/day/${t}`,
    },
    {
      label: 'Work Tracker Sheets',
      hint: 'SMM & custom True/False sheets with share link',
      icon: <Table2 size={17} />,
      iconCls: 'border border-[var(--high-border)] bg-[var(--high-bg)] text-[var(--high-fg)]',
      to: '/sheets',
    },
    {
      label: 'Request a Correction',
      hint: 'Submit a locked-week adjustment',
      icon: <FileEdit size={17} />,
      iconCls: 'border border-[var(--orange-border)]/60 bg-[var(--orange-bg)] text-[var(--orange-fg)]',
      to: '/correction',
    },
    {
      label: 'Apply for Leave',
      hint: 'Full day, half day, or multi-day',
      icon: <Plane size={17} />,
      iconCls: 'border border-[var(--emerald)]/25 bg-[var(--high-bg)] text-[var(--high-fg)]',
      to: '/leave/apply',
    },
    {
      label: 'Raise a Helpdesk Ticket',
      hint: 'Access, bug, or support request',
      icon: <LifeBuoy size={17} />,
      iconCls: 'border border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)]',
      to: '/helpdesk/new',
    },
  ]

  function handleSaveCheckIn() {
    run(() => {
      saveCheckIn({
        project_id: ciProj || null,
        stage: ciProj ? (activeStage || null) : null,
        mode: ciMode,
        focus: ciFocus,
        blocker: ciBlocker,
        date: t,
      })
      setEditingCi(false)
    }, 'Check-in saved for today')
  }

  return (
    <div className="w-full px-4 pb-28 pt-4 sm:px-6 lg:px-8 md:pb-14 md:pt-5">
      {/* Compact Hero Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-[var(--ink)] sm:text-[26px]">
              {greeting()}, {first}
            </h1>
            <span className="inline-flex items-center rounded-full border border-[var(--border-soft)] bg-[var(--card)] px-2.5 py-0.5 text-xs font-medium text-[var(--muted)]">
              {fmtLongDay(t)}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--muted)] sm:text-sm">
            <span className="font-mono-num font-semibold text-[var(--ink)]">{fmtH(sumH(todays))}</span> logged today
            {avg > 0 && (
              <>
                {' '}· Weekly avg <span className="font-mono-num font-semibold text-[var(--ink)]">{avg.toFixed(1)}h/day</span>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" icon={<ListChecks size={15} />} onClick={() => nav(`/day/${t}`)}>
            Day View
          </Button>
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => nav('/add')}>
            Log Work
          </Button>
        </div>
      </div>

      {/* 3-Step Quick Guide for Fast Daily Tracking */}
      <div className="mt-3 grid grid-cols-1 gap-2 rounded-[14px] border border-[var(--border-soft)] bg-[var(--card)] p-2.5 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setEditingCi(true)}
          className="flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left transition hover:bg-[var(--tile)]"
        >
          <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--high-bg)] text-xs font-bold text-[var(--high-fg)]">1</span>
          <span className="min-w-0 text-xs"><b className="text-[var(--ink)]">Morning Check-In</b> <span className="text-[var(--muted)]">· Set focus &amp; location</span></span>
        </button>
        <button
          type="button"
          onClick={() => nav('/add')}
          className="flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left transition hover:bg-[var(--tile)]"
        >
          <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--medium-bg)] text-xs font-bold text-[var(--medium-fg)]">2</span>
          <span className="min-w-0 text-xs"><b className="text-[var(--ink)]">Log Hours</b> <span className="text-[var(--muted)]">· Click any week cell or + Log Work</span></span>
        </button>
        <button
          type="button"
          onClick={() => nav('/leave/apply')}
          className="flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left transition hover:bg-[var(--tile)]"
        >
          <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--orange-bg)] text-xs font-bold text-[var(--orange-fg)]">3</span>
          <span className="min-w-0 text-xs"><b className="text-[var(--ink)]">Leave &amp; Fixes</b> <span className="text-[var(--muted)]">· Apply leave or request correction</span></span>
        </button>
      </div>

      {/* KPI Row */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={<Clock size={18} />} value={<span className="font-mono-num">{fmtH(sumH(todays))}</span>} label="Hours Logged" onClick={() => nav(`/day/${t}`)} />
        <Stat icon={<FolderOpen size={18} />} value={<span className="font-mono-num">{projects}</span>} label="Projects Touched" tone="sky" onClick={() => nav('/projects')} />
        <Stat icon={<CheckCircle2 size={18} />} value={<span className="font-mono-num">{stagesDone}</span>} label="Stages Completed" tone="green" />
        <Stat icon={<Trophy size={18} />} value={<span className="font-mono-num">{applause.length}</span>} label="Achievements" tone="orange" onClick={() => nav('/achievements')} />
      </div>

      {/* Today's Morning Check-In Card */}
      <Card
        className="mt-4 p-3.5 sm:p-4"
        title={
          <div className="flex flex-wrap items-center gap-2">
            <Radio size={16} className="text-[var(--emerald)]" />
            <span>Today&apos;s Check-In</span>
            {existingCi && (
              <Pill tone="Approved">{existingCi.mode === 'Work From Home' ? 'WFH' : existingCi.mode}</Pill>
            )}
          </div>
        }
        action={
          existingCi && editingCi ? (
            <Button variant="outline" size="sm" onClick={() => setEditingCi(false)}>
              Cancel
            </Button>
          ) : existingCi && !editingCi ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--high-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--high-fg)]">
              <CheckCircle2 size={12} /> Checked In
            </span>
          ) : null
        }
      >
        {existingCi && !editingCi ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {existingCi.project_id ? (
                  <span className="font-mono-num text-xs font-semibold text-[var(--ink)]">
                    {store.get('projects', existingCi.project_id)?.code} · {store.get('projects', existingCi.project_id)?.name}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-[var(--muted)]">Internal / General</span>
                )}
                {existingCi.stage && (
                  <span className="inline-flex items-center rounded-[8px] bg-[var(--medium-bg)] px-2 py-0.5 text-xs font-medium text-[var(--medium-fg)]">
                    {existingCi.stage}
                  </span>
                )}
                <span className="text-sm text-[var(--ink)]">— {existingCi.focus}</span>
              </div>
              {existingCi.blocker && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--low-border)] bg-[var(--low-bg)] px-2.5 py-1 text-xs font-medium text-[var(--low-fg)]">
                  <AlertCircle size={13} /> Blocker: {existingCi.blocker}
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
                <Clock size={12} /> Updated {timeAgo(existingCi.updated_at)}
              </span>
              <Button variant="warning" size="sm" icon={<Pencil size={13} />} onClick={() => setEditingCi(true)}>
                Edit check-in
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Primary project">
                <Select
                  value={ciProj}
                  onChange={(e) => {
                    setCiProj(e.target.value)
                    setCiStage('')
                  }}
                >
                  <option value="">Internal / Ops</option>
                  {assigned.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Current stage">
                <Select value={activeStage} onChange={(e) => setCiStage(e.target.value)} disabled={!ciProj || stageList.length === 0}>
                  {stageList.length === 0 ? <option value="">General</option> : stageList.map((st) => <option key={st} value={st}>{st}</option>)}
                </Select>
              </Field>
              <Field label="Work mode" asGroup>
                <Segmented
                  size="sm"
                  value={ciMode}
                  onChange={setCiMode}
                  options={s.locations.map((loc) => ({ value: loc, label: loc === 'Work From Home' ? 'WFH' : loc }))}
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <Field label="Today's focus" required className="sm:col-span-6">
                <Input
                  value={ciFocus}
                  maxLength={160}
                  onChange={(e) => setCiFocus(e.target.value)}
                  placeholder="What are you shipping or progressing today?"
                />
              </Field>
              <Field label="Blocker (optional)" className="sm:col-span-4">
                <Input
                  value={ciBlocker}
                  maxLength={160}
                  onChange={(e) => setCiBlocker(e.target.value)}
                  placeholder="Waiting on assets, client approval, access..."
                />
              </Field>
              <div className="flex items-end sm:col-span-2">
                <Button variant="success" block onClick={handleSaveCheckIn} icon={<CheckCircle2 size={15} />}>
                  {existingCi ? 'Update Check-In' : 'Save Check-In'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {assigned.length === 0 && (
        <Card className="mt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Hourglass className="mt-0.5 shrink-0 text-[var(--orange-fg)]" size={20} />
              <div className="space-y-1">
                <div className="font-semibold text-[var(--ink)]">Allocations Pending</div>
                <p className="text-sm text-[var(--muted)]">You haven&apos;t been assigned to a project yet. You can still log internal time (meetings, training). If this seems wrong, raise a Helpdesk ticket.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={() => nav('/add')} icon={<Plus size={14} />}>Log internal time</Button>
              <Button size="sm" variant="warning" onClick={() => nav('/helpdesk/new')} icon={<LifeBuoy size={14} />}>Contact Helpdesk</Button>
            </div>
          </div>
        </Card>
      )}

      {missing.length > 0 && (
        <div className="mt-3">
          <Info tone="amber" icon={<AlertCircle size={16} className="mt-0.5 shrink-0" />}>
            You haven&apos;t logged any work for <b>{missing.slice(-2).map((d) => `${DOW_LONG[dow(d)]} (${fmtDate(d)})`).join(' and ')}</b>
            {missing.length > 2 && ` and ${missing.length - 2} more day(s)`}.{' '}
            <button
              type="button"
              className="ml-1 inline-flex items-center rounded-md border border-[var(--orange-border)] bg-[var(--orange-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--orange-fg)] transition hover:opacity-90"
              onClick={() => nav(`/add?date=${missing[missing.length - 1]}`)}
            >
              Add now
            </button>
          </Info>
        </div>
      )}

      {/* Main Weekly Grid */}
      <div className="mt-4"><WeekPanel /></div>

      {/* Bottom 12-Col Desktop Summary Row */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card title="Quick Links & Actions" className="lg:col-span-4">
          <div className="space-y-2">
            {links.map((l) => (
              <button
                key={l.to}
                type="button"
                onClick={() => nav(l.to)}
                className="group flex w-full items-center gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/40 px-3 py-2.5 text-left transition hover:border-[var(--border-hover)] hover:bg-[var(--card)] active:scale-[0.99]"
              >
                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]', l.iconCls)}>
                  {l.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[var(--ink)]">{l.label}</div>
                  <div className="truncate text-xs text-[var(--muted)]">{l.hint}</div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-soft)] bg-[var(--card)] px-2.5 py-1 text-xs font-semibold text-[var(--muted)] transition group-hover:border-[var(--brand-btn)] group-hover:bg-[var(--medium-bg)] group-hover:text-[var(--medium-fg)]">
                  Open <ChevronRight size={13} />
                </span>
              </button>
            ))}
          </div>
        </Card>

        <Card
          title={
            <div className="flex items-center gap-2">
              <span>Today&apos;s Entries</span>
              <span className="rounded-full bg-[var(--tile)] px-2 py-0.5 font-mono-num text-xs font-semibold text-[var(--ink)]">
                {todays.length}
              </span>
            </div>
          }
          action={
            <Button size="sm" variant="outline" onClick={() => nav(`/day/${t}`)}>
              View all
            </Button>
          }
          className="lg:col-span-5"
        >
          {todays.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-[12px] border border-dashed border-[var(--border-soft)] bg-[var(--tile)]/40 p-4 sm:flex-row sm:items-center">
              <p className="text-sm text-[var(--muted)]">No work logged yet today.</p>
              <Button size="sm" variant="primary" icon={<Plus size={14} />} onClick={() => nav(`/add?date=${t}`)}>
                Log Today
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-soft)]">
              {todays.slice(0, 4).map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0.5 last:pb-0.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cx(
                          'h-2 w-2 shrink-0 rounded-full',
                          e.project_id ? 'bg-[var(--brand-btn)]' : 'bg-[var(--orange)]',
                        )}
                      />
                      <span className="truncate font-semibold text-[var(--ink)]">{projectLabel(e)}</span>
                      {e.stage && (
                        <span className="rounded-md bg-[var(--tile)] px-1.5 py-0.5 text-xs text-[var(--muted)]">
                          {e.stage}
                        </span>
                      )}
                    </div>
                    {e.deliverable_url && (
                      <a
                        href={e.deliverable_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[var(--medium-fg)] hover:underline"
                      >
                        <ExternalLink size={12} /> Proof link
                      </a>
                    )}
                  </div>
                  <span className="shrink-0 rounded-lg border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 py-1 font-mono-num text-xs font-bold text-[var(--ink)]">
                    {fmtH(e.hours)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Recognition"
          action={
            <Button size="sm" variant="outline" onClick={() => nav('/achievements')}>
              All awards
            </Button>
          }
          className="lg:col-span-3"
        >
          {applause[0] ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--high-bg)] text-[var(--high-fg)]">
                  <Trophy size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[var(--ink)]">{applause[0].badge ? applause[0].badge : 'Great work!'}</div>
                  <div className="text-xs text-[var(--muted)]">From {applause[0].from_name}</div>
                </div>
              </div>
              <p className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/50 p-3 text-sm text-[var(--ink)]">
                “{applause[0].message}”
              </p>
            </div>
          ) : (
            <p className="text-sm text-[var(--muted)]">Your recognitions will show up here.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
