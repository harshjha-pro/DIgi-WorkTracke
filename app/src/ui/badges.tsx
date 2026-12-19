import { Trophy, Rocket, Lightbulb, Users, Star, Puzzle } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from './kit'

export const BADGE_STYLE: Record<string, { icon: ReactNode; bg: string; fg: string }> = {
  'Milestone Achiever': { icon: <Trophy size={26} />, bg: 'bg-[var(--high-bg)]', fg: 'text-[var(--high-fg)]' },
  'Fast Learner': { icon: <Rocket size={26} />, bg: 'bg-[var(--medium-bg)]', fg: 'text-[var(--medium-fg)]' },
  Innovation: { icon: <Lightbulb size={26} />, bg: 'bg-[var(--tile)]', fg: 'text-[var(--ink)]' },
  'Team Player': { icon: <Users size={26} />, bg: 'bg-[var(--medium-bg)]', fg: 'text-[var(--medium-fg)]' },
  'Client Champion': { icon: <Star size={26} />, bg: 'bg-[var(--high-bg)]', fg: 'text-[var(--high-fg)]' },
  'Problem Solver': { icon: <Puzzle size={26} />, bg: 'bg-[var(--low-bg)]', fg: 'text-[var(--low-fg)]' },
}

export function BadgeTile({ name, count, earned = true, selected, onClick }: { name: string; count?: number; earned?: boolean; selected?: boolean; onClick?: () => void }) {
  const s = BADGE_STYLE[name] ?? BADGE_STYLE['Milestone Achiever']
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={cx('relative flex flex-col items-center gap-2 rounded-[20px] border bg-[var(--card)] p-3.5 text-center transition disabled:cursor-default', selected ? 'border-[var(--ink-soft)] ring-2 ring-[var(--lilac-500)]/50' : 'border-[var(--border-soft)] hover:border-[var(--border-hover)]', !earned && 'opacity-45 grayscale')}>
      <span className={cx('flex h-12 w-12 items-center justify-center rounded-[14px]', s.bg, s.fg)}>{s.icon}</span>
      <span className="text-[13px] font-medium leading-tight text-[var(--ink)]">{name}</span>
      {count ? <span className="absolute right-2.5 top-2.5 rounded-full bg-[var(--lilac-badge)] px-2 py-0.5 font-mono-num text-xs font-medium text-[var(--ink)]">×{count}</span> : null}
    </button>
  )
}
