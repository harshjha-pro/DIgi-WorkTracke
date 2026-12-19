import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpRight, Award, Bell, CalendarDays, CheckCircle2, Clock,
  ExternalLink, FolderKanban, LifeBuoy, Plane, Search, Users,
} from 'lucide-react'
import { Avatar, Button, Card, Drawer, Empty, Input, Pill, Progress, Sparkline, StatusDot, run, useStore } from '../../ui/kit'
import { DonutCard } from '../../ui/charts'
import { nudgeEmployee } from '../../lib/actions'
import { addDays, fmtDate, fmtRange, isWeekend, range, timeAgo, today, weekStart } from '../../lib/dates'
import {
  approvedLeaveOn, checkInOn, entriesOn, fmtH, healthOf, HEALTH_COLORS, isBillableProject,
  missingDays, projectLabel, projectUsed, settings, sumH, utilizationTarget,
} from '../../lib/logic'
import type { Employee } from '../../lib/types'

function loadChipClass(hrs: number, hasLeave: boolean, isFuture: boolean, isMissing: boolean) {
  if (hasLeave) return 'bg-[var(--medium-bg)] text-[var(--medium-fg)]'
  if (hrs > 9) return 'bg-[var(--low-bg)] text-[var(--low-fg)] font-semibold'
  if (hrs > 8) return 'bg-[var(--warn-bg)] text-[var(--warn-fg)] font-semibold'
  if (hrs >= 6) return 'bg-[var(--high-bg)] text-[var(--high-fg)] font-semibold'
  if (hrs > 0) return 'bg-[var(--tile)] text-[var(--ink)] font-medium'
  if (isMissing && !isFuture) return 'bg-[var(--low-bg)]/70 text-[var(--low-fg)]'
  return 'bg-[var(--tile)]/60 text-[var(--muted-2)]'
}

export default function AdminHome() {
  const nav = useNavigate()
  const store = useStore()
  const t = today()
  const ws = weekStart(t)
  const [weekOffset, setWeekOffset] = useState<0 | -7>(0)
  const [search, setSearch] = useState('')
  const [drawerEmpId, setDrawerEmpId] = useState<string | null>(null)
  const [nudged, setNudged] = useState<Record<string, boolean>>({})

  const viewWs = addDays(ws, weekOffset)
  const workDays = useMemo(() => [0, 1, 2, 3, 4].map((d) => addDays(viewWs, d)), [viewWs])
  const lastDays = useMemo(() => [0, 1, 2, 3, 4].map((d) => addDays(ws, d - 7)), [ws])
  const curDays = useMemo(() => [0, 1, 2, 3, 4].map((d) => addDays(ws, d)), [ws])

  const allEmps = store.all('employees')
  const activeEmps = useMemo(
    () => allEmps.filter((e) => e.role === 'employee' && e.status === 'active').sort((a, b) => a.name.localeCompare(b.name)),
    [allEmps],
  )
  const filteredEmps = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return activeEmps
    return activeEmps.filter((e) => e.name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q) || e.email.toLowerCase().includes(q))
  }, [activeEmps, search])

  const entries = store.all('entries')
  const checkins = store.all('checkins')
  const projects = store.all('projects').filter((p) => p.status === 'active')
  const pendingLeave = store.all('leaves').filter((l) => l.status === 'Pending')
  const pendingCorr = store.all('corrections').filter((c) => c.status === 'Pending')
  const openTickets = store.all('tickets').filter((x) => x.status === 'Open' || x.status === 'In Progress')
  const targetUtil = utilizationTarget()

  // KPI computations for current week
  const curWeekEntries = useMemo(
    () => entries.filter((e) => e.date >= curDays[0] && e.date <= curDays[4]),
    [entries, curDays],
  )
  const prevWeekEntries = useMemo(
    () => entries.filter((e) => e.date >= lastDays[0] && e.date <= lastDays[4]),
    [entries, lastDays],
  )
  const elapsedWeekdays = Math.max(1, curDays.filter((d) => d <= t && !isWeekend(d)).length)
  const weeklyCapNow = Math.max(1, activeEmps.length * elapsedWeekdays * 8)
  const weeklyCapPrev = Math.max(1, activeEmps.length * 5 * 8)
  const curTotalH = sumH(curWeekEntries)
  const prevTotalH = sumH(prevWeekEntries)
  const utilPct = Math.round((curTotalH / weeklyCapNow) * 100)
  const prevUtilPct = Math.round((prevTotalH / weeklyCapPrev) * 100)
  const utilDelta = utilPct - prevUtilPct

  const todayCheckIns = useMemo(() => checkins.filter((c) => c.date === t), [checkins, t])
  const checkedInIds = useMemo(() => new Set(todayCheckIns.map((c) => c.employee_id)), [todayCheckIns])
  const onLeaveToday = activeEmps.filter((e) => approvedLeaveOn(e.id, t))
  const activeOnline = activeEmps.filter((e) => !approvedLeaveOn(e.id, t) && (checkedInIds.has(e.id) || sumH(entriesOn(e.id, t)) > 0))
  const missingCheckInEmps = activeEmps.filter((e) => e.join_date <= t && !approvedLeaveOn(e.id, t) && !checkedInIds.has(e.id))

  const billableH = sumH(curWeekEntries.filter((e) => isBillableProject(e.project_id)))
  const billPct = curTotalH > 0 ? Math.round((billableH / curTotalH) * 100) : 0
  const pendingActionsCount = pendingLeave.length + pendingCorr.length + openTickets.length

  // Sparkline 6-day series (Mon-Fri previous/current blended to today)
  const sparkDates = useMemo(() => range(addDays(t, -5), t), [t])
  const utilSpark = useMemo(
    () => sparkDates.map((d) => {
      const cap = Math.max(1, activeEmps.length * 8)
      return Math.round((sumH(entries.filter((e) => e.date === d)) / cap) * 100)
    }),
    [sparkDates, entries, activeEmps.length],
  )
  const staffSpark = useMemo(
    () => sparkDates.map((d) => new Set(entries.filter((e) => e.date === d).map((e) => e.employee_id)).size),
    [sparkDates, entries],
  )
  const billSpark = useMemo(
    () => sparkDates.map((d) => {
      const dayEs = entries.filter((e) => e.date === d)
      const tot = sumH(dayEs)
      const b = sumH(dayEs.filter((e) => isBillableProject(e.project_id)))
      return tot > 0 ? Math.round((b / tot) * 100) : 0
    }),
    [sparkDates, entries],
  )
  const pendingSpark = useMemo(
    () => [Math.max(1, pendingActionsCount + 2), Math.max(1, pendingActionsCount + 1), pendingActionsCount + 1, pendingActionsCount, Math.max(0, pendingActionsCount - 1), pendingActionsCount],
    [pendingActionsCount],
  )

  // Projects summary
  const projectCards = useMemo(
    () => [...projects].sort((a, b) => {
      const pa = a.allocated_hours > 0 ? projectUsed(a.id) / a.allocated_hours : 0
      const pb = b.allocated_hours > 0 ? projectUsed(b.id) / b.allocated_hours : 0
      return pb - pa
    }),
    [projects],
  )

  const healthCounts = (['On Track', 'At Risk', 'Over Budget'] as const).map((h) => ({
    label: h,
    value: projects.filter((p) => healthOf(p) === h).length,
    color: HEALTH_COLORS[h],
  }))

  // Rail items: Checked-in (blockers first) + missing check-in triage
  const triageFeed = useMemo(() => {
    const activeCards = todayCheckIns
      .map((ci) => {
        const emp = allEmps.find((e) => e.id === ci.employee_id)
        if (!emp) return null
        const proj = ci.project_id ? store.get('projects', ci.project_id) : undefined
        const proof = entriesOn(emp.id, t).find((e) => e.deliverable_url)?.deliverable_url
        return { kind: 'checkin' as const, emp, ci, proj, proof }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => (b.ci.blocker ? 1 : 0) - (a.ci.blocker ? 1 : 0))

    const missingCards = missingCheckInEmps.map((emp) => {
      const lastEntry = entries
        .filter((e) => e.employee_id === emp.id)
        .sort((a, b) => b.date.localeCompare(a.date))[0]
      const assigned = store.all('assignments').find((a) => a.employee_id === emp.id)
      const proj = assigned ? store.get('projects', assigned.project_id) : undefined
      return { kind: 'missing' as const, emp, lastDate: lastEntry?.date ?? null, proj }
    })

    return { activeCards, missingCards }
  }, [todayCheckIns, allEmps, missingCheckInEmps, entries, store, t])

  const drawerEmp: Employee | undefined = drawerEmpId ? allEmps.find((e) => e.id === drawerEmpId) : undefined
  const drawerCheckIn = drawerEmp ? checkInOn(drawerEmp.id, t) : undefined
  const drawerMissing = drawerEmp ? missingDays(drawerEmp, addDays(t, -14), addDays(t, -1)) : []
  const drawerWeekEntries = drawerEmp ? entries.filter((e) => e.employee_id === drawerEmp.id && e.date >= viewWs && e.date <= addDays(viewWs, 6)) : []
  const drawerProjects = drawerEmp
    ? store.all('assignments').filter((a) => a.employee_id === drawerEmp.id).map((a) => store.get('projects', a.project_id)).filter(Boolean)
    : []

  const recentAwards = store.all('applause').sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3)

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 pb-24 pt-6 sm:px-6 md:px-8 md:pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
            {settings().org_name} Command / {fmtRange(viewWs, addDays(viewWs, 4))}
          </p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-[var(--ink)] sm:text-[30px]">
            Operations &amp; Capacity
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className={`rounded-[8px] px-3 py-1.5 font-medium transition ${weekOffset === 0 ? 'bg-[var(--brand-btn)] text-[var(--ink-on-action)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
            >
              This Week
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(-7)}
              className={`rounded-[8px] px-3 py-1.5 font-medium transition ${weekOffset === -7 ? 'bg-[var(--brand-btn)] text-[var(--ink-on-action)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
            >
              Last Week
            </button>
          </div>
          <Button variant="secondary" size="sm" icon={<Clock size={14} />} onClick={() => nav('/admin/hours')}>All Hours</Button>
          <Button size="sm" icon={<FolderKanban size={14} />} onClick={() => nav('/admin/projects/new')}>+ New Project</Button>
        </div>
      </div>

      {/* 4 KPI Strip with Sparklines */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--muted)]">Team Utilization</span>
            <Pill tone={utilPct >= targetUtil ? 'green' : 'amber'}>{utilPct >= targetUtil ? 'Healthy' : 'Below Target'}</Pill>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="font-mono-num text-[28px] font-semibold leading-none text-[var(--ink)]">{utilPct}%</div>
              <div className="mt-1.5 text-xs text-[var(--muted)]">
                {utilDelta >= 0 ? `+${utilDelta}%` : `${utilDelta}%`} vs last week
              </div>
            </div>
            <Sparkline points={utilSpark} color="var(--emerald)" />
          </div>
        </div>

        <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--muted)]">Active Staff Online</span>
            <Pill tone="indigo">Live</Pill>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="font-mono-num text-[28px] font-semibold leading-none text-[var(--ink)]">
                {activeOnline.length}<span className="text-base font-medium text-[var(--muted)]">/{activeEmps.length}</span>
              </div>
              <div className="mt-1.5 text-xs text-[var(--muted)]">
                {checkedInIds.size} checked in · {onLeaveToday.length} on leave
              </div>
            </div>
            <Sparkline points={staffSpark} color="var(--indigo)" />
          </div>
        </div>

        <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--card)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--muted)]">Billable vs Internal</span>
            <Pill tone="muted">Target {targetUtil}%</Pill>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="font-mono-num text-[28px] font-semibold leading-none text-[var(--ink)]">
                {billPct}% <span className="text-base font-medium text-[var(--muted)]">/ {curTotalH > 0 ? 100 - billPct : 0}%</span>
              </div>
              <div className="mt-1.5 text-xs text-[var(--muted)]">{fmtH(billableH)} billable this week</div>
            </div>
            <Sparkline points={billSpark} color="var(--ink-soft)" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => nav(pendingLeave.length ? '/admin/leave' : pendingCorr.length ? '/admin/corrections' : '/admin/helpdesk')}
          className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--border-hover)] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--muted)]">Pending Approvals</span>
            <Pill tone={pendingActionsCount > 0 ? 'amber' : 'green'}>
              {pendingActionsCount > 0 ? 'Action Needed' : 'All Clear'}
            </Pill>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="font-mono-num text-[28px] font-semibold leading-none text-[var(--ink)]">{pendingActionsCount}</div>
              <div className="mt-1.5 text-xs text-[var(--muted)]">
                {pendingLeave.length} leave · {pendingCorr.length} edits · {openTickets.length} tickets
              </div>
            </div>
            <Sparkline points={pendingSpark} color={pendingActionsCount > 0 ? 'var(--warn-fg)' : 'var(--emerald)'} />
          </div>
        </button>
      </div>

      {/* Main Asymmetric Split: Capacity Heatmap (8) + Live Check-Ins & Triage (4) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card
          className="lg:col-span-8"
          pad={false}
          title={
            <div>
              <div className="text-[15px] font-semibold text-[var(--ink)]">Team Capacity Heatmap</div>
              <div className="text-xs font-normal text-[var(--muted)]">Daily logged hours &amp; utilization load · Click any row for breakdown</div>
            </div>
          }
          action={
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
              <span className="hidden items-center gap-1.5 sm:inline-flex"><span className="h-2.5 w-2.5 rounded-full bg-[var(--emerald)]" />Healthy (6–8h)</span>
              <span className="hidden items-center gap-1.5 sm:inline-flex"><span className="h-2.5 w-2.5 rounded-full bg-[var(--warn-fg)]" />High (&gt;8h)</span>
              <span className="hidden items-center gap-1.5 sm:inline-flex"><span className="h-2.5 w-2.5 rounded-full bg-[var(--low-fg)]" />Over (&gt;9h)</span>
            </div>
          }
        >
          <div className="border-b border-[var(--border-soft)] px-4 py-2.5">
            <div className="relative max-w-xs">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter employee or role..."
                aria-label="Filter team capacity heatmap by employee or role"
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          {filteredEmps.length === 0 ? (
            <div className="p-6"><Empty title="No matching employees" icon={<Users size={20} />} /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-soft)] text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                    <th className="px-4 py-2.5">Team Member</th>
                    {workDays.map((d) => (
                      <th key={d} className="px-2 py-2.5 text-center font-mono-num">
                        {new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase()}
                      </th>
                    ))}
                    <th className="px-4 py-2.5 text-right font-mono-num">Weekly</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {filteredEmps.map((emp) => {
                    const empCi = checkInOn(emp.id, t)
                    const onLeaveNow = approvedLeaveOn(emp.id, t)
                    const modeStr = onLeaveNow ? 'Leave' : empCi?.mode ?? emp.default_location
                    const dayHrs = workDays.map((d) => ({
                      d,
                      hrs: sumH(entriesOn(emp.id, d)),
                      leave: Boolean(approvedLeaveOn(emp.id, d)),
                      isFuture: d > t,
                      isMissing: d <= t && d >= emp.join_date && !isWeekend(d) && sumH(entriesOn(emp.id, d)) === 0 && !approvedLeaveOn(emp.id, d),
                    }))
                    const weeklySum = dayHrs.reduce((a, x) => a + x.hrs, 0)
                    return (
                      <tr
                        key={emp.id}
                        onClick={() => setDrawerEmpId(emp.id)}
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDrawerEmpId(emp.id) } }}
                        className="cursor-pointer transition hover:bg-[var(--tile)]/70 focus-visible:bg-[var(--tile)]"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="relative">
                              <Avatar name={emp.name} size={34} />
                              <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[var(--card)] p-0.5">
                                <StatusDot mode={modeStr} />
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[var(--ink)]">{emp.name}</div>
                              <div className="truncate text-xs text-[var(--muted)]">
                                {emp.code} · {modeStr === 'Work From Home' ? 'WFH' : modeStr}
                              </div>
                            </div>
                          </div>
                        </td>
                        {dayHrs.map((cell) => (
                          <td key={cell.d} className="px-1.5 py-3 text-center">
                            <span className={`inline-flex min-w-[46px] justify-center rounded-[9px] px-2 py-1 font-mono-num text-xs ${loadChipClass(cell.hrs, cell.leave, cell.isFuture, cell.isMissing)}`}>
                              {cell.leave ? 'Leave' : cell.hrs > 0 ? `${cell.hrs.toFixed(1)}h` : '—'}
                            </span>
                          </td>
                        ))}
                        <td className="px-4 py-3 text-right">
                          <span className={`font-mono-num text-xs font-semibold ${weeklySum > 40 ? 'text-[var(--low-fg)]' : weeklySum >= 32 ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}`}>
                            {weeklySum.toFixed(1)}h
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Live Check-Ins & Missing Log Triage Rail */}
        <Card
          className="lg:col-span-4"
          title={
            <div>
              <div className="text-[15px] font-semibold text-[var(--ink)]">Live Today Check-Ins</div>
              <div className="text-xs font-normal text-[var(--muted)]">Real-time focus &amp; missing log triage</div>
            </div>
          }
          action={<Pill tone="indigo">{triageFeed.activeCards.length} Active</Pill>}
        >
          <div className="space-y-3">
            {triageFeed.activeCards.map(({ emp, ci, proj, proof }) => (
              <div
                key={ci.id}
                className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--tile)]/55 p-3 transition hover:border-[var(--border-hover)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDrawerEmpId(emp.id)}
                      className="truncate text-left text-xs font-semibold text-[var(--ink)] hover:text-[var(--emerald)] hover:underline"
                    >
                      {emp.name}
                    </button>
                    {proj && <span className="font-mono-num text-xs text-[var(--muted)]">{proj.code}</span>}
                  </div>
                  {ci.blocker ? (
                    <Pill tone="red">Blocker</Pill>
                  ) : ci.stage ? (
                    <Pill tone="indigo">{ci.stage}</Pill>
                  ) : (
                    <Pill tone="green">{ci.mode === 'Work From Home' ? 'WFH' : ci.mode}</Pill>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink)]">{ci.focus}</p>
                {ci.blocker && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[var(--low-fg)]">
                    <AlertTriangle size={12} className="shrink-0" /> {ci.blocker}
                  </p>
                )}
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  {proof ? (
                    <a
                      href={proof}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 font-medium text-[var(--medium-fg)] hover:underline"
                    >
                      <ExternalLink size={12} /> Proof link
                    </a>
                  ) : (
                    <span>{ci.mode === 'Work From Home' ? 'Remote' : ci.mode}</span>
                  )}
                  <span>{timeAgo(ci.updated_at)}</span>
                </div>
              </div>
            ))}

            {triageFeed.missingCards.map(({ emp, lastDate, proj }) => (
              <div
                key={emp.id}
                className="rounded-[14px] border border-[var(--low-border)] bg-[var(--low-bg)]/40 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setDrawerEmpId(emp.id)}
                      className="truncate text-xs font-semibold text-[var(--ink)] hover:underline"
                    >
                      {emp.name}
                    </button>
                    {proj && <span className="ml-1.5 font-mono-num text-xs text-[var(--muted)]">{proj.code}</span>}
                  </div>
                  <Pill tone="amber">Missing Check-In</Pill>
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">No morning check-in recorded yet for today.</p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--muted)]">
                    {lastDate ? `Last seen: ${fmtDate(lastDate, true)}` : 'No logs yet'}
                  </span>
                  <Button
                    size="sm"
                    disabled={Boolean(nudged[emp.id])}
                    onClick={() => run(() => {
                      nudgeEmployee(emp.id)
                      setNudged((p) => ({ ...p, [emp.id]: true }))
                    }, `Reminder sent to ${emp.name}`)}
                  >
                    {nudged[emp.id] ? 'Nudged' : 'Nudge'}
                  </Button>
                </div>
              </div>
            ))}

            {triageFeed.activeCards.length === 0 && triageFeed.missingCards.length === 0 && (
              <Empty title="No active check-ins yet" text="Everyone assigned is on leave or off-shift today." icon={<CheckCircle2 size={20} />} />
            )}
          </div>
        </Card>
      </div>

      {/* Active Client Projects Strip */}
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--ink)]">Active Client Projects</h2>
          <button
            type="button"
            onClick={() => nav('/admin/projects')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--medium-fg)] hover:underline"
          >
            View all {projects.length} projects <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {projectCards.slice(0, 4).map((p) => {
            const used = projectUsed(p.id)
            const h = healthOf(p, used)
            const pct = p.allocated_hours > 0 ? used / p.allocated_hours : 0
            const openTasks = store.all('tasks').filter((tk) => tk.project_id === p.id && tk.status !== 'done').length
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => nav(`/admin/projects/${p.id}`)}
                className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--border-hover)] active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono-num text-xs text-[var(--muted)]">
                    {p.code} {p.client_name ? `· ${p.client_name}` : ''}
                  </span>
                  <Pill tone={h === 'On Track' ? 'green' : h === 'At Risk' ? 'amber' : 'red'}>{h}</Pill>
                </div>
                <div className="mt-1.5 truncate text-[15px] font-semibold text-[var(--ink)]">{p.name}</div>
                <div className="mt-3 flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-[var(--muted)]">{openTasks} active tasks</span>
                  <span className="font-mono-num font-semibold text-[var(--ink)]">
                    {fmtH(used)} / {fmtH(p.allocated_hours)}
                  </span>
                </div>
                <Progress className="mt-2" value={pct} color={HEALTH_COLORS[h]} />
              </button>
            )
          })}
        </div>
      </div>

      {/* Bottom Summary: Portfolio Health Donut + Approvals & Recognition */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5" title="Portfolio Health" action={<Button variant="ghost" size="sm" onClick={() => nav('/admin/analytics')}>Analytics</Button>}>
          <DonutCard data={healthCounts} center={`${projects.length}`} sub="active" />
        </Card>

        <Card className="lg:col-span-7" title="Pending Queue & Team Recognition">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button type="button" onClick={() => nav('/admin/leave')} className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--tile)]/60 p-3 text-left transition hover:border-[var(--border-hover)]">
              <div className="flex items-center gap-2 text-xs text-[var(--muted)]"><Plane size={14} /> Leave Requests</div>
              <div className="mt-1 font-mono-num text-xl font-semibold text-[var(--ink)]">{pendingLeave.length}</div>
            </button>
            <button type="button" onClick={() => nav('/admin/corrections')} className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--tile)]/60 p-3 text-left transition hover:border-[var(--border-hover)]">
              <div className="flex items-center gap-2 text-xs text-[var(--muted)]"><Bell size={14} /> Time Corrections</div>
              <div className="mt-1 font-mono-num text-xl font-semibold text-[var(--ink)]">{pendingCorr.length}</div>
            </button>
            <button type="button" onClick={() => nav('/admin/helpdesk')} className="rounded-[14px] border border-[var(--border-soft)] bg-[var(--tile)]/60 p-3 text-left transition hover:border-[var(--border-hover)]">
              <div className="flex items-center gap-2 text-xs text-[var(--muted)]"><LifeBuoy size={14} /> Support Tickets</div>
              <div className="mt-1 font-mono-num text-xl font-semibold text-[var(--ink)]">{openTickets.length}</div>
            </button>
          </div>

          <div className="mt-4 space-y-2">
            {recentAwards.map((a) => {
              const e = allEmps.find((x) => x.id === a.employee_id)
              return (
                <div key={a.id} className="flex items-center gap-3 rounded-[12px] bg-[var(--tile)]/55 px-3 py-2 text-xs">
                  <Award size={15} className="shrink-0 text-[var(--emerald)]" />
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-[var(--ink)]">{e?.name ?? 'Team'}</span>
                    <span className="text-[var(--muted)]"> — {a.message}</span>
                  </div>
                  {a.badge && <Pill tone="green">{a.badge}</Pill>}
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      {/* Contextual Employee Slide-Over Drawer */}
      <Drawer
        open={Boolean(drawerEmp)}
        onClose={() => setDrawerEmpId(null)}
        title={drawerEmp?.name}
        subtitle={drawerEmp ? `${drawerEmp.code} · ${drawerEmp.email}` : ''}
        footer={drawerEmp && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="secondary" size="sm" icon={<CalendarDays size={14} />} onClick={() => { setDrawerEmpId(null); nav(`/admin/calendar/${drawerEmp.id}`) }}>
              Calendar
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => { setDrawerEmpId(null); nav(`/admin/hours?emp=${drawerEmp.id}`) }}>
                Time Logs
              </Button>
              <Button size="sm" onClick={() => { setDrawerEmpId(null); nav(`/admin/employees/${drawerEmp.id}`) }}>
                Full Profile
              </Button>
            </div>
          </div>
        )}
      >
        {drawerEmp && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-3.5">
              <Avatar name={drawerEmp.name} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <StatusDot mode={approvedLeaveOn(drawerEmp.id, t) ? 'Leave' : drawerCheckIn?.mode ?? drawerEmp.default_location} />
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    {approvedLeaveOn(drawerEmp.id, t) ? 'On Approved Leave' : drawerCheckIn?.mode ?? drawerEmp.default_location}
                  </span>
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">
                  Joined {fmtDate(drawerEmp.join_date, true)} · {drawerMissing.length} missing workdays (14d)
                </div>
              </div>
              {!drawerCheckIn && !approvedLeaveOn(drawerEmp.id, t) && (
                <Button
                  size="sm"
                  disabled={Boolean(nudged[drawerEmp.id])}
                  onClick={() => run(() => {
                    nudgeEmployee(drawerEmp.id)
                    setNudged((p) => ({ ...p, [drawerEmp.id]: true }))
                  }, `Reminder sent to ${drawerEmp.name}`)}
                >
                  {nudged[drawerEmp.id] ? 'Nudged' : 'Nudge'}
                </Button>
              )}
            </div>

            <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-3.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Today&apos;s Check-In</div>
              {drawerCheckIn ? (
                <div className="mt-2 space-y-1.5 text-xs">
                  <p className="text-[var(--ink)]">{drawerCheckIn.focus}</p>
                  {drawerCheckIn.blocker && (
                    <div className="rounded-lg bg-[var(--low-bg)] px-2.5 py-1.5 font-medium text-[var(--low-fg)]">
                      Blocker: {drawerCheckIn.blocker}
                    </div>
                  )}
                  <div className="text-[var(--muted)]">Updated {timeAgo(drawerCheckIn.updated_at)}</div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[var(--muted)]">No check-in submitted yet today.</p>
              )}
            </div>

            <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-[var(--muted)]">Assigned Projects ({drawerProjects.length})</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {drawerProjects.length ? drawerProjects.map((p) => p && (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => { setDrawerEmpId(null); nav(`/admin/projects/${p.id}`) }}
                    className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:border-[var(--border-hover)]"
                  >
                    <span className="font-mono-num text-[var(--muted)]">{p.code}</span> {p.name}
                  </button>
                )) : <span className="text-xs text-[var(--muted)]">No active assignments</span>}
              </div>
            </div>

            <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-[var(--muted)]">Week Logs ({fmtH(sumH(drawerWeekEntries))})</span>
              </div>
              <div className="mt-2 space-y-2">
                {drawerWeekEntries.length === 0 ? (
                  <div className="text-xs text-[var(--muted)]">No entries logged this week yet.</div>
                ) : drawerWeekEntries.slice(0, 6).map((e) => (
                  <div key={e.id} className="rounded-[12px] bg-[var(--tile)]/60 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--ink)]">{projectLabel(e)}</span>
                      <span className="font-mono-num font-semibold text-[var(--emerald)]">{fmtH(e.hours)}</span>
                    </div>
                    <div className="mt-0.5 text-[var(--muted)]">{fmtDate(e.date, true)} · {e.stage || e.category || 'General'}</div>
                    {e.deliverable_url && (
                      <a
                        href={e.deliverable_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 font-medium text-[var(--medium-fg)] hover:underline"
                      >
                        <ExternalLink size={11} /> View deliverable proof
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  )
}
