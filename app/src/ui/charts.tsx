import { Empty } from './kit'
import { BarChart3 } from 'lucide-react'
import { largestRemainderPct } from '../lib/logic'

export const PALETTE = ['#2563EB', '#059669', '#D97706', '#7C3AED', '#E11D48', '#0891B2', '#475569', '#4F46E5']

export interface Slice { label: string; value: number; color?: string }

export function Donut({ data, size = 140, thickness = 18, center, sub }: { data: Slice[]; size?: number; thickness?: number; center?: string; sub?: string }) {
  const total = data.reduce((a, d) => a + d.value, 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  let off = 0
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--tile)" strokeWidth={thickness} />
      {total > 0 && data.map((d, i) => {
        const len = (d.value / total) * c
        const el = (
          <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={d.color ?? PALETTE[i % PALETTE.length]} strokeWidth={thickness}
            strokeDasharray={`${Math.max(0, len - (data.length > 1 ? 2 : 0))} ${c}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        )
        off += len
        return el
      })}
      {center && <text x="50%" y={sub ? '47%' : '50%'} dominantBaseline="middle" textAnchor="middle" className="fill-ink" style={{ fontSize: size * 0.15, fontWeight: 700 }}>{center}</text>}
      {sub && <text x="50%" y="62%" dominantBaseline="middle" textAnchor="middle" fill="var(--muted)" style={{ fontSize: Math.max(11, Math.round(size * 0.085)) }}>{sub}</text>}
    </svg>
  )
}

export function Legend({ data, unit = '%', total }: { data: Slice[]; unit?: '%' | 'h'; total?: number }) {
  const t = total ?? data.reduce((a, d) => a + d.value, 0)
  const pcts = unit === '%' ? largestRemainderPct(data.map((d) => d.value)) : []
  return (
    <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
      {data.map((d, i) => (
        <li key={d.label} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: d.color ?? PALETTE[i % PALETTE.length] }} />
          <span className="min-w-0 flex-1 truncate text-ink">{d.label}</span>
          <span className="font-mono-num font-semibold text-ink">{unit === '%' ? `${t ? pcts[i] : 0}%` : `${+d.value.toFixed(2)}h`}</span>
        </li>
      ))}
    </ul>
  )
}

/** Groups small slices into “Other” so legends stay readable. */
export function topN(data: Slice[], n = 5): Slice[] {
  const s = [...data].sort((a, b) => b.value - a.value)
  if (s.length <= n) return s
  const rest = s.slice(n - 1).reduce((a, d) => a + d.value, 0)
  return [...s.slice(0, n - 1), { label: 'Other', value: rest, color: 'var(--muted-2)' }]
}

export function DonutCard({ data, center, sub, unit }: { data: Slice[]; center?: string; sub?: string; unit?: '%' | 'h' }) {
  if (!data.length || data.every((d) => d.value === 0)) return <Empty title="No data for this range" icon={<BarChart3 size={24} />} />
  const d = topN(data)
  return (
    <div className="flex items-center gap-4">
      <Donut data={d} center={center} sub={sub} size={128} />
      <Legend data={d} unit={unit} />
    </div>
  )
}

export function LineChart({ points, height = 150, color = '#2563EB', unit = 'h' }: { points: { label: string; value: number }[]; height?: number; color?: string; unit?: string }) {
  if (!points.length || points.every((p) => p.value === 0)) return <Empty title="No data for this range" icon={<BarChart3 size={24} />} />
  const W = 320
  const H = height
  const pl = 28, pr = 8, pt = 10, pb = 22
  const max = Math.max(1, ...points.map((p) => p.value)) * 1.15
  const x = (i: number) => pl + (points.length === 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (points.length - 1))
  const y = (v: number) => pt + (H - pt - pb) * (1 - v / max)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ')
  const area = `${path} L${x(points.length - 1)},${H - pb} L${x(0)},${H - pb} Z`
  const ticks = [0, max / 2, max].map((v) => Math.round(v))
  const step = Math.ceil(points.length / 8)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      <defs>
        <linearGradient id={`g${color.slice(1)}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".18" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} stroke="var(--border-soft)" />
          <text x={pl - 4} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="var(--muted)">{t}</text>
        </g>
      ))}
      <path d={area} fill={`url(#g${color.slice(1)})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r="3" fill="#fff" stroke={color} strokeWidth="2"><title>{`${p.label}: ${+p.value.toFixed(2)}${unit}`}</title></circle>
          {i % step === 0 && <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--muted)">{p.label}</text>}
        </g>
      ))}
    </svg>
  )
}

export function HBars({ data, unit = 'h', color = '#2563EB', max }: { data: { label: string; value: number; sub?: string; color?: string }[]; unit?: string; color?: string; max?: number }) {
  if (!data.length) return <Empty title="No data for this range" icon={<BarChart3 size={24} />} />
  const m = max ?? Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1 flex justify-between gap-2 text-xs">
            <span className="truncate text-ink">{d.label}{d.sub && <span className="ml-1 text-muted">{d.sub}</span>}</span>
            <span className="shrink-0 font-semibold text-ink">{+d.value.toFixed(2)}{unit}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--tile)]">
            <div className="h-full rounded-full" style={{ width: `${(d.value / m) * 100}%`, background: d.color ?? color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function VBars({ data, height = 140, color = '#2563EB', unit = 'h' }: { data: { label: string; value: number; color?: string }[]; height?: number; color?: string; unit?: string }) {
  if (!data.length || data.every((d) => d.value === 0)) return <Empty title="No data for this range" icon={<BarChart3 size={24} />} />
  const m = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="flex items-end gap-1.5" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${d.label}: ${+d.value.toFixed(2)}${unit}`}>
          <span className="font-mono-num text-xs font-semibold text-muted">{d.value ? +d.value.toFixed(1) : ''}</span>
          <div className="w-full max-w-8 rounded-t-md" style={{ height: `${(d.value / m) * (height - 34)}px`, background: d.color ?? color, minHeight: d.value ? 3 : 0 }} />
          <span className="w-full truncate text-center text-xs text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  )
}
