import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Check, ExternalLink, Globe, Lock, X } from 'lucide-react'
import { store } from '../lib/db'
import type { WorkSheet } from '../lib/types'
import { fmtDate } from '../lib/dates'

export default function PublicSheet() {
  const { token } = useParams()
  const [sheet, setSheet] = useState<WorkSheet | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      const api = store.getApiUrl()
      if (api !== null && token) {
        try {
          const res = await fetch(`${api}/api/public/sheet/${encodeURIComponent(token)}`)
          const json = (await res.json()) as { sheet?: WorkSheet; error?: string }
          if (!active) return
          if (!res.ok || !json.sheet) {
            setError(json.error || 'Shared sheet not found or no longer public.')
          } else {
            setSheet(json.sheet)
          }
          setLoading(false)
          return
        } catch {
          // fall back to local store if offline
        }
      }
      const local = store.all('sheets').find((s) => s.is_public && s.public_token === token)
      if (!active) return
      if (!local) setError('Shared sheet not found or no longer public.')
      else setSheet(local)
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [token])

  return (
    <div className="min-h-dvh bg-[var(--canvas)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-[1280px] space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] px-5 py-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-3">
            <img src="/dfologo1_opt.webp" alt="Digifluence Logo" width={128} height={128} className="brand-logo-img h-8 w-8 object-contain" />
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight text-[var(--ink)]">Digifluence</div>
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
                Work Tracker
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--high-border)] bg-[var(--high-bg)] px-3 py-1 text-xs font-semibold text-[var(--high-fg)]">
            <Globe size={13} /> Public Live View
          </span>
        </header>

        {loading ? (
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-8 text-center text-sm text-[var(--muted)]">
            Loading shared sheet…
          </div>
        ) : error || !sheet ? (
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--tile)] text-[var(--muted)]">
              <Lock size={20} />
            </div>
            <h1 className="text-lg font-semibold text-[var(--ink)]">Sheet Unavailable</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">{error || 'This link is private or expired.'}</p>
          </div>
        ) : (
          <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-5 shadow-[var(--shadow-card)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-[var(--ink)]">{sheet.title}</h1>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Maintained by <b className="text-[var(--ink)]">{sheet.owner_name}</b> · Updated {fmtDate(sheet.updated_at.slice(0, 10), true)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {sheet.resource_url && (
                  <a
                    href={sheet.resource_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--orange-border)] bg-[var(--orange-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--orange-fg)] transition hover:bg-[var(--orange-btn)] hover:text-white"
                  >
                    <ExternalLink size={13} />
                    {sheet.resource_label || 'Open Drive / PDF'}
                  </a>
                )}
                <span className="font-mono-num text-xs text-[var(--muted)]">{sheet.rows.length} rows · {sheet.columns.length} columns</span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[12px] border border-[var(--border-soft)]">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-soft)] bg-[var(--tile)]">
                    <th className="min-w-[180px] border-r border-[var(--border-soft)] px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                      Row / Item
                    </th>
                    {sheet.columns.map((c) => (
                      <th key={c.id} className="min-w-[130px] border-r border-[var(--border-soft)] px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--ink)] last:border-r-0">
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {sheet.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="border-r border-[var(--border-soft)] px-3.5 py-2.5 font-medium text-[var(--ink)]">
                        {r.label}
                      </td>
                      {sheet.columns.map((c) => {
                        const val = r.cells[c.id]
                        if (c.type === 'boolean') {
                          const on = Boolean(val)
                          return (
                            <td key={c.id} className="border-r border-[var(--border-soft)] px-3.5 py-2.5 last:border-r-0">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                  on
                                    ? 'border-[var(--high-border)] bg-[var(--high-bg)] text-[var(--high-fg)]'
                                    : 'border-[var(--low-border)] bg-[var(--low-bg)] text-[var(--low-fg)]'
                                }`}
                              >
                                {on ? <Check size={12} strokeWidth={2.5} /> : <X size={12} />}
                                {on ? 'TRUE' : 'FALSE'}
                              </span>
                            </td>
                          )
                        }
                        if (c.type === 'link' && typeof val === 'string' && val.trim()) {
                          return (
                            <td key={c.id} className="border-r border-[var(--border-soft)] px-3.5 py-2.5 text-xs last:border-r-0">
                              <a
                                href={val}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[var(--medium-fg)] hover:underline"
                              >
                                <ExternalLink size={12} /> Open link
                              </a>
                            </td>
                          )
                        }
                        return (
                          <td key={c.id} className="border-r border-[var(--border-soft)] px-3.5 py-2.5 text-xs text-[var(--ink)] last:border-r-0">
                            {typeof val === 'string' && val ? val : '—'}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
