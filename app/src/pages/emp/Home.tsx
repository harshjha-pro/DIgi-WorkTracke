import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle, CheckCircle2, ChevronRight, Clock, ExternalLink, FileEdit,
  FolderOpen, Hourglass, LifeBuoy, ListChecks, Plane, Plus, Radio, Trophy,
} from 'lucide-react'
import { Button, Card, Field, Info, Input, Pill, Segmented, Select, Stat, run, useStore } from '../../ui/kit'
import { WeekPanel } from './WeekView'
import { currentUser, saveCheckIn } from '../../lib/actions'
import { addDays, DOW_LONG, dow, fmtDate, timeAgo, today, weekStart } from '../../lib/dates'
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
    { label: "Today's Work", icon: <ListChecks size={18} />, to: `/day/${t}` },
    { label: 'Request a Correction', icon: <FileEdit size={18} />, to: '/correction' },
    { label: 'Apply for Leave', icon: <Plane size={18} />, to: '/leave/apply' },
    { label: 'Raise a Helpdesk Ticket', icon: <LifeBuoy size={18} />, to: '/helpdesk/new' },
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
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-6 sm:px-6 md:px-8 md:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.015em] text-[var(--ink)] sm:text-[28px]">{greeting()}, {first}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Here is your work snapshot and morning check-in for today</p>
        </div>
        <Button icon={<Plus size={16} />} onClick={() => nav('/add')}>Log Work</Button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={<Clock size={18} />} value={fmtH(sumH(todays))} label="Hours Logged" onClick={() => nav(`/day/${t}`)} />
        <Stat icon={<FolderOpen size={18} />} value={projects} label="Projects Touched" tone="sky" onClick={() => nav('/projects')} />
        <Stat icon={<CheckCircle2 size={18} />} value={stagesDone} label="Stages Completed" tone="green" />
        <Stat icon={<Trophy size={18} />} value={applause.length} label="Achievements" tone="amber" onClick={() => nav('/achievements')} />
      </div>

      {/* Today's Morning Check-In Card */}
      <Card
        className="mt-5"
        title={
          <div className="flex items-center gap-2">
            <Radio size={16} className="text-[var(--emerald)]" />
            <span>Today&apos;s Check-In</span>
            {existingCi && <Pill tone="green">{existingCi.mode === 'Work From Home' ? 'WFH' : existingCi.mode}</Pill>}
          </div>
        }
        action={
          existingCi && !editingCi ? (
            <Button variant="ghost" size="sm" onClick={() => setEditingCi(true)}>Edit check-in</Button>
          ) : existingCi && editingCi ? (
            <Button variant="ghost" size="sm" onClick={() => setEditingCi(false)}>Cancel</Button>
          ) : null
        }
      >
        {existingCi && !editingCi ? (
          <div className="flex flex-wrap items-start justify-between gap-3 text-sm">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {existingCi.project_id ? (
                  <span className="font-mono-num text-xs font-semibold text-[var(--ink)]">
                    {store.get('projects', existingCi.project_id)?.code} · {store.get('projects', existingCi.project_id)?.name}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-[var(--muted)]">Internal / General</span>
                )}
                {existingCi.stage && <Pill tone="indigo">{existingCi.stage}</Pill>}
              </div>
              <p className="text-[var(--ink)]">{existingCi.focus}</p>
              {existingCi.blocker && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--low-bg)] px-2.5 py-1 text-xs font-medium text-[var(--low-fg)]">
                  <AlertCircle size={13} /> Blocker: {existingCi.blocker}
                </div>
              )}
            </div>
            <span className="text-xs text-[var(--muted)]">Updated {timeAgo(existingCi.updated_at)}</span>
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
              <Field label="Today's focus" required className="sm:col-span-7">
                <Input
                  value={ciFocus}
                  maxLength={160}
                  onChange={(e) => setCiFocus(e.target.value)}
                  placeholder="What are you shipping or progressing today?"
                />
              </Field>
              <Field label="Blocker (optional)" className="sm:col-span-5">
                <Input
                  value={ciBlocker}
                  maxLength={160}
                  onChange={(e) => setCiBlocker(e.target.value)}
                  placeholder="Waiting on assets, client approval, access..."
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleSaveCheckIn} icon={<CheckCircle2 size={15} />}>
                {existingCi ? 'Update Check-In' : 'Save Check-In'}
              </Button>
            </div>
          </div>
        )}
      </Card>

      {assigned.length === 0 && (
        <Card className="mt-5">
          <div className="flex items-start gap-3">
            <Hourglass className="mt-0.5 text-[var(--medium-fg)]" size={22} />
            <div className="space-y-2">
              <div className="font-semibold text-[var(--ink)]">Allocations Pending</div>
              <p className="text-sm text-[var(--muted)]">You haven&apos;t been assigned to a project yet. You can still log internal time (meetings, training). If this seems wrong, raise a Helpdesk ticket.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => nav('/add')} icon={<Plus size={14} />}>Log internal time</Button>
                <Button size="sm" variant="outline" onClick={() => nav('/helpdesk/new')}>Contact Helpdesk</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
        <span>
          <span className="font-mono-num font-semibold text-[var(--ink)]">{fmtH(sumH(todays))}</span> logged today
          {avg > 0 && <> · Your average this week: <b className="font-mono-num text-[var(--ink)]">{avg.toFixed(1)} hrs/day</b></>}
        </span>
      </div>

      {missing.length > 0 && (
        <div className="mt-4">
          <Info tone="amber" icon={<AlertCircle size={16} className="mt-0.5 shrink-0" />}>
            You haven&apos;t logged any work for <b>{missing.slice(-2).map((d) => `${DOW_LONG[dow(d)]} (${fmtDate(d)})`).join(' and ')}</b>
            {missing.length > 2 && ` and ${missing.length - 2} more day(s)`}.{' '}
            <button type="button" className="font-semibold underline hover:text-[var(--ink)]" onClick={() => nav(`/add?date=${missing[missing.length - 1]}`)}>Add now</button>
          </Info>
        </div>
      )}

      <div className="mt-6"><WeekPanel /></div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Quick links">
          <div className="divide-y divide-[var(--border-soft)]">
            {links.map((l) => (
              <button
                key={l.to}
                type="button"
                onClick={() => nav(l.to)}
                className="flex w-full items-center gap-3 py-3 text-left text-sm font-medium text-[var(--ink)] transition first:pt-1 last:pb-1 hover:text-[var(--emerald)] active:scale-[0.99]"
              >
                <span className="text-[var(--medium-fg)]">{l.icon}</span>
                <span className="flex-1">{l.label}</span>
                <ChevronRight size={16} className="text-[var(--muted)]" />
              </button>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          {applause[0] ? (
            <Card>
              <div className="flex items-center gap-3">
                <Trophy size={28} className="shrink-0 text-[var(--emerald)]" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[var(--ink)]">{applause[0].badge ? applause[0].badge : 'Great work!'}</div>
                  <div className="truncate text-sm text-[var(--muted)]">“{applause[0].message}” — {applause[0].from_name}</div>
                  <button type="button" onClick={() => nav('/achievements')} className="mt-1 text-xs font-semibold text-[var(--medium-fg)] hover:underline">
                    View achievements →
                  </button>
                </div>
              </div>
            </Card>
          ) : (
            <Card><p className="text-sm text-[var(--muted)]">Your recognitions will show up here.</p></Card>
          )}

          <Card
            title="Today's entries"
            action={<button type="button" className="text-xs font-semibold text-[var(--medium-fg)] hover:underline" onClick={() => nav(`/day/${t}`)}>View all</button>}
          >
            {todays.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No work logged yet today.</p>
            ) : todays.slice(0, 4).map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-2 border-b border-[var(--border-soft)] py-2 text-sm last:border-b-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[var(--ink)]">
                    {projectLabel(e)}
                    {e.stage && <span className="text-[var(--muted)]"> · {e.stage}</span>}
                  </div>
                  {e.deliverable_url && (
                    <a
                      href={e.deliverable_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--medium-fg)] hover:underline"
                    >
                      <ExternalLink size={11} /> Proof link
                    </a>
                  )}
                </div>
                <b className="shrink-0 font-mono-num text-[var(--ink)]">{fmtH(e.hours)}</b>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  )
}
