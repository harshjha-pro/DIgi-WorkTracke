import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BarChart3, Camera, CheckCircle2, Clock, Download, Eye, EyeOff, FolderKanban, KeyRound, Lock, LogOut,
  MapPin, Plane, ShieldCheck, Trash2, Trophy, UserCheck,
} from 'lucide-react'
import { Avatar, Button, Card, Field, Info, Input, Page, Pill, cx, run, toast, useStore } from '../../ui/kit'
import { changeOwnPassword, currentUser, logout, updateOwnLocation, updateOwnProfile } from '../../lib/actions'
import { fmtDate, monthStart, today } from '../../lib/dates'
import { assignedProjects, entriesOf, fmtH, leaveDays, settings, sumH } from '../../lib/logic'
import { SyncBadge } from '../../ui/Layout'

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected image.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Unsupported image format.'))
      img.onload = () => {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(String(reader.result))
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export default function Profile() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(u.name)
  const [email, setEmail] = useState(u.email)
  const [title, setTitle] = useState(u.title ?? '')
  const [phone, setPhone] = useState(u.phone ?? '')
  const [avatarUrl, setAvatarUrl] = useState(u.avatar_url ?? '')

  const [curPw, setCurPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)

  const [loc, setLoc] = useState(u.default_location)
  const locs = [...new Set([...settings().locations, u.default_location])]

  const t = today()
  const year = t.slice(0, 4)
  const projects = assignedProjects(u.id)
  const monthHours = sumH(entriesOf(u.id, monthStart(t), t))
  const approvedLeave = store
    .all('leaves')
    .filter((l) => l.employee_id === u.id && l.status === 'Approved' && l.start_date.startsWith(year))
    .reduce((a, l) => a + leaveDays(l), 0)
  const awardsCount = store.all('applause').filter((a) => a.employee_id === u.id).length

  const handlePhotoPick = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast('Please choose an image file (PNG, JPG, WebP).', 'err')
      return
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file)
      setAvatarUrl(dataUrl)
      run(() => updateOwnProfile({ name, email, phone, title, avatar_url: dataUrl }), 'Profile photo updated')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Unable to upload photo.', 'err')
    }
  }

  const handleRemovePhoto = () => {
    setAvatarUrl('')
    run(() => updateOwnProfile({ name, email, phone, title, avatar_url: '' }), 'Profile photo removed')
  }

  const handleSaveProfile = (ev: FormEvent) => {
    ev.preventDefault()
    run(() => updateOwnProfile({ name, email, phone, title, avatar_url: avatarUrl }), 'Profile details saved')
  }

  const handlePasswordChange = async (ev: FormEvent) => {
    ev.preventDefault()
    if (newPw !== confirmPw) {
      toast('New passwords do not match.', 'err')
      return
    }
    try {
      await changeOwnPassword(curPw, newPw)
      toast('Password updated')
      setCurPw('')
      setNewPw('')
      setConfirmPw('')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Unable to update password.', 'err')
    }
  }

  return (
    <Page title="Profile & Settings" subtitle="Edit your photo, name, email, password, and work preferences" back>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 6 cols: Profile Photo + Account Info + Default Work Location */}
        <div className="space-y-4 lg:col-span-6">
          <Card
            title={
              <span className="flex items-center gap-2">
                <UserCheck size={17} className="text-[var(--brand-btn)]" />
                <span>Profile Photo &amp; Account Details</span>
              </span>
            }
            className="space-y-5"
          >
            {/* Photo Upload / Replace / Remove */}
            <div className="flex flex-wrap items-center gap-4 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)]/55 p-3.5">
              <Avatar name={name || u.name} src={avatarUrl || undefined} size={72} />
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-[var(--ink)]">{u.name}</h2>
                    <Pill tone="Active">Active</Pill>
                  </div>
                  <div className="truncate text-xs text-[var(--muted)]">{u.code} · Joined {fmtDate(u.join_date, true)}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    aria-label="Upload profile photo"
                    onChange={handlePhotoPick}
                    className="hidden"
                  />
                  <Button type="button" size="sm" variant="primary" icon={<Camera size={14} />} onClick={() => fileRef.current?.click()}>
                    {avatarUrl ? 'Replace Photo' : 'Upload Photo'}
                  </Button>
                  {avatarUrl && (
                    <Button type="button" size="sm" variant="danger" icon={<Trash2 size={14} />} onClick={handleRemovePhoto}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Editable Name, Email, Title, Phone */}
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label="Full Name" required>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    autoComplete="name"
                  />
                </Field>
                <Field label="Work Email" required>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@digifluence.com"
                    autoComplete="email"
                  />
                </Field>
                <Field label="Role / Job Title">
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. UI Designer, Developer"
                  />
                </Field>
                <Field label="Phone (Optional)">
                  <Input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                  />
                </Field>
              </div>
              <Button type="submit" variant="success" block icon={<CheckCircle2 size={16} />}>
                Save Profile
              </Button>
            </form>

            {/* Assigned Projects */}
            <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5 text-sm">
              <div className="text-xs font-medium text-[var(--muted)]">Assigned Projects</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {projects.length === 0 ? (
                  <span className="text-xs font-medium text-[var(--muted)]">Allocations pending</span>
                ) : (
                  projects.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--border-soft)] bg-[var(--card)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                    >
                      <span className="font-mono-num text-[var(--medium-fg)]">{p.code}</span>
                      <span>{p.name}</span>
                    </span>
                  ))
                )}
              </div>
            </div>
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <MapPin size={17} className="text-[var(--brand-btn)]" />
                <span>Default Work Location</span>
              </span>
            }
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              {locs.map((l) => (
                <label
                  key={l}
                  className={cx(
                    'flex cursor-pointer items-center gap-2.5 rounded-[12px] border px-3 py-2.5 text-sm font-medium transition',
                    loc === l
                      ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                      : 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                    !u.location_editable && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <input
                    type="radio"
                    name="loc"
                    checked={loc === l}
                    disabled={!u.location_editable}
                    onChange={() => setLoc(l)}
                    className="accent-[var(--brand-btn)]"
                  />
                  <span className="truncate">{l}</span>
                </label>
              ))}
            </div>

            {u.location_editable ? (
              <Button
                type="button"
                variant="success"
                block
                icon={<CheckCircle2 size={16} />}
                disabled={loc === u.default_location}
                onClick={() => run(() => updateOwnLocation(loc), 'Default location saved')}
              >
                Save Default Location
              </Button>
            ) : (
              <Info tone="blue" icon={<Lock size={15} className="mt-0.5 shrink-0" />}>
                Your default location is managed by Admin.
              </Info>
            )}
          </Card>
        </div>

        {/* Right 6 cols: Password & Security + Workspace Snapshot */}
        <div className="space-y-4 lg:col-span-6">
          <Card
            title={
              <span className="flex items-center gap-2">
                <KeyRound size={17} className="text-[var(--orange-fg)]" />
                <span>Password &amp; Security</span>
              </span>
            }
            className="space-y-4"
          >
            <form onSubmit={handlePasswordChange} className="space-y-3.5">
              <Field label="Current Password" hint="Required if you previously set a custom password">
                <div className="relative">
                  <Input
                    type={showPw ? 'text' : 'password'}
                    value={curPw}
                    onChange={(e) => setCurPw(e.target.value)}
                    placeholder="Enter current password"
                    autoComplete="current-password"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </Field>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label="New Password" required>
                  <Input
                    type={showPw ? 'text' : 'password'}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="At least 4 characters"
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Confirm New Password" required>
                  <Input
                    type={showPw ? 'text' : 'password'}
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                  />
                </Field>
              </div>
              <Button type="submit" variant="warning" block icon={<KeyRound size={15} />}>
                Update Password
              </Button>
            </form>
          </Card>

          <Card title="Workspace Snapshot" className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Clock size={14} className="text-[var(--medium-fg)]" />
                  <span>Hours This Month</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{fmtH(monthHours)}</div>
              </div>

              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <FolderKanban size={14} className="text-[var(--brand-btn)]" />
                  <span>Active Projects</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{projects.length}</div>
              </div>

              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Plane size={14} className="text-[var(--orange-fg)]" />
                  <span>Approved Leave ({year})</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{approvedLeave}d</div>
              </div>

              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Trophy size={14} className="text-[var(--high-fg)]" />
                  <span>Awards Received</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{awardsCount}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" icon={<BarChart3 size={14} />} onClick={() => nav('/analytics')}>
                Analytics
              </Button>
              <Button type="button" size="sm" variant="outline" icon={<Plane size={14} />} onClick={() => nav('/leave/history')}>
                Leave History
              </Button>
              <Button type="button" size="sm" variant="outline" icon={<Download size={14} />} onClick={() => nav('/export')}>
                Export Data
              </Button>
            </div>
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <ShieldCheck size={17} className="text-[var(--emerald)]" />
                <span>Sync &amp; Session</span>
              </span>
            }
            className="space-y-4"
          >
            <div className="space-y-2.5 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--muted)]">Sync Status</span>
                <SyncBadge />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-2.5">
                <span className="text-xs font-medium text-[var(--muted)]">Location Self-Edit</span>
                <span className="text-xs font-semibold text-[var(--ink)]">{u.location_editable ? 'Enabled' : 'Managed by Admin'}</span>
              </div>
            </div>

            <Button
              type="button"
              variant="danger"
              block
              icon={<LogOut size={16} />}
              onClick={() => {
                logout()
                nav('/login')
              }}
            >
              Switch User / Log Out
            </Button>
          </Card>
        </div>
      </div>
    </Page>
  )
}
