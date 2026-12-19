import { useState } from 'react'
import { Settings as Cog, Plus, X, RefreshCw, Lock, Clock, CheckCircle2, Bell, Cloud, RotateCcw } from 'lucide-react'
import { Button, Card, Field, Info, Input, Page, Pill, Select, Tabs, Toggle, run, toast, useStore } from '../../ui/kit'
import { extendCutoff, saveSettings } from '../../lib/actions'
import { getCloudConfig, setCloudConfig } from '../../lib/db'
import { addDays, DOW_LONG, fmtDate, fmtDateTime, fmtTime, today, weekStart } from '../../lib/dates'
import { DEFAULT_SETTINGS, baseLockAt, isWeekLocked, lockAt, settings } from '../../lib/logic'
import type { OrgSettings } from '../../lib/types'

export default function SettingsPage() {
  const store = useStore()
  const [tab, setTab] = useState<'org' | 'tracker' | 'notif' | 'cloud'>('org')
  const [s, setS] = useState<OrgSettings>(settings())
  const [newLoc, setNewLoc] = useState('')
  const ws = weekStart(today())
  const weeks = [0, 1, 2, 3, 4].map((n) => addDays(ws, -7 * n))
  const [extWeek, setExtWeek] = useState(weeks.find((w) => isWeekLocked(w)) ?? ws)
  const [extUntil, setExtUntil] = useState(() => {
    const d = new Date(Date.now() + 2 * 86400000)
    d.setMinutes(0, 0, 0)
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  })
  const [extReason, setExtReason] = useState('')
  const cfg = getCloudConfig()
  const [url, setUrl] = useState(cfg?.url ?? '')
  const [key, setKey] = useState(cfg?.key ?? '')
  const save = () => run(() => saveSettings(s), 'Settings saved')
  const preview = baseLockAt(ws, s)

  return (
    <Page title="Settings" subtitle="Configure organization defaults, weekly cutoff rules, notifications, and cloud sync" icon={<Cog size={22} />}>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'org', label: 'Organization' },
          { value: 'tracker', label: 'Work Tracker' },
          { value: 'notif', label: 'Notifications' },
          { value: 'cloud', label: 'Cloud Sync' },
        ]}
      />

      <div className="space-y-5">
        {tab === 'org' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card title="Organization Profile & KPIs" className="space-y-4 lg:col-span-6">
              <Field label="Organization Name">
                <Input value={s.org_name} onChange={(e) => setS({ ...s, org_name: e.target.value })} />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Target Billable Utilization (%)" hint="Used across Operations & Analytics KPIs">
                  <Input
                    className="font-mono-num"
                    type="number"
                    min={10}
                    max={100}
                    value={s.target_utilization ?? 75}
                    onChange={(e) => setS({ ...s, target_utilization: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Default Work Location" hint="Used for newly added employees">
                  <Select value={s.default_location} onChange={(e) => setS({ ...s, default_location: e.target.value })}>
                    {s.locations.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            </Card>

            <Card title="Work Location Options" className="space-y-4 lg:col-span-6">
              <div className="flex flex-wrap gap-2">
                {s.locations.map((l) => (
                  <span
                    key={l}
                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--brand-btn)]/25 bg-[var(--medium-bg)] py-1.5 pl-3 pr-2 text-xs font-semibold text-[var(--medium-fg)]"
                  >
                    <span>{l}</span>
                    <button
                      type="button"
                      disabled={s.locations.length <= 1}
                      onClick={() =>
                        setS({
                          ...s,
                          locations: s.locations.filter((x) => x !== l),
                          default_location: s.default_location === l ? s.locations.find((x) => x !== l)! : s.default_location,
                        })
                      }
                      className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--card)] disabled:opacity-30"
                      aria-label={`Remove ${l}`}
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  aria-label="Add new work location"
                  placeholder="Add location (e.g. Client Site)"
                  value={newLoc}
                  onChange={(e) => setNewLoc(e.target.value)}
                />
                <Button
                  type="button"
                  variant="primary"
                  icon={<Plus size={14} />}
                  disabled={!newLoc.trim() || s.locations.includes(newLoc.trim())}
                  onClick={() => {
                    setS({ ...s, locations: [...s.locations, newLoc.trim()] })
                    setNewLoc('')
                  }}
                >
                  Add
                </Button>
              </div>
              <p className="text-xs text-[var(--muted)]">
                At least one option must remain. Per-employee location overrides are configured in Employee Details.
              </p>
            </Card>
          </div>
        )}

        {tab === 'tracker' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left 6 cols: Weekly Cutoff + Other Rules */}
            <div className="space-y-4 lg:col-span-6">
              <Card title="Weekly Cutoff Schedule" className="space-y-4">
                <p className="text-sm text-[var(--muted)]">
                  After this moment, the week&apos;s entries become read-only for employees (Admin can still edit).
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Cutoff Day">
                    <Select value={s.cutoff_day} onChange={(e) => setS({ ...s, cutoff_day: Number(e.target.value) })}>
                      {DOW_LONG.map((d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Cutoff Time">
                    <Input type="time" value={s.cutoff_time} onChange={(e) => setS({ ...s, cutoff_time: e.target.value })} />
                  </Field>
                </div>
                <Info icon={<Lock size={14} className="mt-0.5 shrink-0" />}>
                  This week (from {fmtDate(ws)}) would lock on{' '}
                  <b>{preview.toLocaleString([], { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</b>. Fri–Sun
                  cutoffs lock the same week; Mon–Thu cutoffs lock the previous week.
                </Info>
              </Card>

              <Card title="Leave, Helpdesk & Calendar Rules" className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Retroactive Leave Window (days)" hint="How far back employees may request leave">
                    <Input
                      className="font-mono-num"
                      type="number"
                      min={0}
                      value={s.retro_leave_days}
                      onChange={(e) => setS({ ...s, retro_leave_days: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Flag Open Tickets After (days)" hint="Highlights aging tickets in Helpdesk">
                    <Input
                      className="font-mono-num"
                      type="number"
                      min={1}
                      value={s.ticket_flag_days}
                      onChange={(e) => setS({ ...s, ticket_flag_days: Number(e.target.value) })}
                    />
                  </Field>
                </div>
                <div className="flex items-center justify-between rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] px-3.5 py-3">
                  <span className="text-sm font-medium text-[var(--ink)]">Show weekend in Week View by default</span>
                  <Toggle checked={s.show_weekend} onChange={(v) => setS({ ...s, show_weekend: v })} />
                </div>
              </Card>
            </div>

            {/* Right 6 cols: Extend Cutoff + Allocation Thresholds */}
            <div className="space-y-4 lg:col-span-6">
              <Card title="Extend Weekly Cutoff (One-Off)" className="space-y-4">
                <p className="text-sm text-[var(--muted)]">
                  Re-opens one specific week until a new deadline. It isn&apos;t a permanent schedule change.
                </p>
                <Field label="Week">
                  <Select value={extWeek} onChange={(e) => setExtWeek(e.target.value)}>
                    {weeks.map((w) => (
                      <option key={w} value={w}>
                        {fmtDate(w)} – {fmtDate(addDays(w, 6), true)} · {isWeekLocked(w) ? 'locked' : `locks ${lockAt(w).toLocaleDateString()}`}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Editable Until">
                    <Input type="datetime-local" value={extUntil} onChange={(e) => setExtUntil(e.target.value)} />
                  </Field>
                  <Field label="Reason">
                    <Input value={extReason} onChange={(e) => setExtReason(e.target.value)} placeholder="e.g. Client audit" />
                  </Field>
                </div>
                <Button
                  type="button"
                  variant="warning"
                  block
                  icon={<Clock size={15} />}
                  onClick={() => run(() => extendCutoff(extWeek, new Date(extUntil).toISOString(), extReason), 'Week re-opened — employees notified')}
                >
                  Extend Cutoff
                </Button>
                {store.all('cutoff_extensions').length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--border-soft)] pt-3">
                    {[...store.all('cutoff_extensions')]
                      .sort((a, b) => b.created_at.localeCompare(a.created_at))
                      .slice(0, 6)
                      .map((x) => (
                        <div key={x.id} className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--tile)] px-3 py-1.5 text-xs">
                          <span className="truncate text-[var(--ink)]">
                            Week of {fmtDate(x.week_start, true)} → {fmtDateTime(x.until)}
                            {x.reason && ` · ${x.reason}`}
                          </span>
                          <Pill>{new Date(x.until) > new Date() ? 'Open' : 'Expired'}</Pill>
                        </div>
                      ))}
                  </div>
                )}
              </Card>

              <Card title="Allocation Thresholds (System-Defined)" className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5 text-sm">
                  {[
                    ['70%', 'Normal', 'bg-[var(--high-bg)] text-[var(--high-fg)]'],
                    ['85%', 'Approaching Allocation', 'bg-[var(--medium-bg)] text-[var(--medium-fg)]'],
                    ['100%', 'Allocation Reached', 'border border-[var(--orange-border,var(--border-soft))] bg-[var(--orange-bg,var(--warn-bg))] text-[var(--orange-fg,var(--warn-fg))]'],
                    ['110%+', 'Significant Overrun', 'border border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)]'],
                  ].map(([p, l, c]) => (
                    <div key={p} className={`rounded-[12px] p-3 ${c}`}>
                      <b className="font-mono-num text-base">{p}</b>
                      <div className="text-xs font-medium">{l}</div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[var(--muted)]">
                  Management signals only — employees are never blocked from logging time. Health: On Track below 100%, At Risk 100–110%, Over Budget at 110%+.
                </p>
              </Card>
            </div>
          </div>
        )}

        {tab === 'notif' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card title="Reminder Timing" className="space-y-4 lg:col-span-7">
              <p className="text-sm text-[var(--muted)]">
                Kept minimal: lock reminder, missing entries, applause received, and projects approaching allocation.
              </p>
              <Field label="Remind employees before the weekly lock (hours)">
                <Input
                  className="font-mono-num"
                  type="number"
                  min={1}
                  max={168}
                  value={s.lock_reminder_hours}
                  onChange={(e) => setS({ ...s, lock_reminder_hours: Number(e.target.value) })}
                />
              </Field>
            </Card>

            <Card
              title={
                <span className="flex items-center gap-2">
                  <Bell size={17} className="text-[var(--brand-btn)]" />
                  <span>Active Alert Triggers</span>
                </span>
              }
              className="space-y-2.5 lg:col-span-5"
            >
              {[
                { title: 'Weekly Cutoff Reminder', desc: `Triggered ${s.lock_reminder_hours}h before lock` },
                { title: 'Missing Time Logs', desc: 'Daily prompt when yesterday has no entry' },
                { title: 'Project Allocation Alerts', desc: 'Notifies admins at 85% / 100% / 110%' },
                { title: 'Applause & Recognition', desc: 'Instant employee notification on badge' },
              ].map((item) => (
                <div key={item.title} className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] px-3 py-2.5 text-xs">
                  <div className="font-semibold text-[var(--ink)]">{item.title}</div>
                  <div className="text-[var(--muted)]">{item.desc}</div>
                </div>
              ))}
            </Card>
          </div>
        )}

        {tab === 'cloud' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card title="Cloud Sync (Supabase)" className="space-y-4 lg:col-span-7">
              <Field label="Project URL">
                <Input placeholder="https://xxxx.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} />
              </Field>
              <Field label="Anon / Publishable Key">
                <Input value={key} onChange={(e) => setKey(e.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="success"
                  icon={<CheckCircle2 size={15} />}
                  onClick={() => {
                    setCloudConfig(url && key ? { url: url.trim(), key: key.trim() } : null)
                    toast('Saved — reloading')
                    setTimeout(() => location.reload(), 600)
                  }}
                >
                  Save &amp; Reload
                </Button>
                {store.status.mode === 'cloud' && (
                  <Button
                    type="button"
                    variant="outline"
                    icon={<RefreshCw size={14} />}
                    onClick={() => void store.sync().then((ok) => toast(ok ? 'Synced' : 'Sync failed', ok ? 'ok' : 'err'))}
                  >
                    Sync now
                  </Button>
                )}
              </div>
            </Card>

            <Card
              title={
                <span className="flex items-center gap-2">
                  <Cloud size={17} className="text-[var(--brand-btn)]" />
                  <span>Connection Status</span>
                </span>
              }
              className="space-y-3 lg:col-span-5"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-[var(--muted)]">Mode:</span>
                <Pill>{store.status.mode === 'cloud' ? 'Cloud' : 'Local only'}</Pill>
                {store.status.lastSync && <span className="text-xs text-[var(--muted)]">last sync {fmtDateTime(store.status.lastSync)}</span>}
              </div>
              {store.status.error && <Info tone="red">{store.status.error}</Info>}
              <p className="text-xs text-[var(--muted)]">
                For a shared deployment, set <code className="font-mono-num">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono-num">VITE_SUPABASE_ANON_KEY</code> at build time so every browser connects automatically. The fields on the left
                override it on this device only.
              </p>
            </Card>
          </div>
        )}

        {tab !== 'cloud' && (
          <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--muted)]">
              Weekly cutoff currently: <b className="text-[var(--ink)]">{DOW_LONG[settings().cutoff_day]} {fmtTime(settings().cutoff_time)}</b>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" icon={<RotateCcw size={14} />} onClick={() => setS({ ...DEFAULT_SETTINGS, org_name: s.org_name })}>
                Reset to Default
              </Button>
              <Button type="button" variant="success" size="lg" icon={<CheckCircle2 size={16} />} onClick={save}>
                Save Settings
              </Button>
            </div>
          </Card>
        )}
      </div>
    </Page>
  )
}
