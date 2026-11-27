import { num, signed } from '../format'

export const DOMAIN: [number, number] = [68.9, 70.4]

interface Vals {
  afrique: number
  inde: number
  total: number
}

interface Props {
  sujet: number
  plafond: number
  v: Vals
  /** Valeurs du dossier V9, dessinées en filigrane derrière les barres courantes. */
  ghost?: Vals
  compact?: boolean
}

const X = (v: number) => ((v - DOMAIN[0]) / (DOMAIN[1] - DOMAIN[0])) * 100
const T = 'left 220ms cubic-bezier(.2,.7,.2,1), width 220ms cubic-bezier(.2,.7,.2,1), background 200ms, border-color 200ms'

function Seg({ from, to, kind, ghost }: { from: number; to: number; kind: 'base' | 'gain' | 'cost' | 'total'; ghost?: boolean }) {
  const l = X(Math.min(from, to))
  const w = Math.max(0.35, Math.abs(X(to) - X(from)))
  const style: React.CSSProperties = { left: `${l}%`, width: `${w}%`, transition: T }
  if (ghost) {
    return <div className="absolute inset-y-[3px] rounded-[4px] border border-dashed border-faint/80" style={style} />
  }
  const cls =
    kind === 'base'
      ? 'bg-ink/85'
      : kind === 'total'
        ? 'bg-accent'
        : kind === 'gain'
          ? 'bg-accent-soft border border-accent-line'
          : 'bg-alert-soft border border-alert/40'
  return <div className={`absolute inset-y-0 rounded-[4px] ${cls}`} style={style} />
}

/** Pont budgétaire horizontal : 70 M€ du sujet → ΔAfrique → ΔInde → budget simulé. Axe resserré, indiqué. */
export function Bridge({ sujet, plafond, v, ghost, compact }: Props) {
  const a1 = sujet + v.afrique
  const g1 = ghost ? sujet + ghost.afrique : 0
  const rows = [
    { label: 'Budget sujet', val: num(sujet), seg: <Seg from={DOMAIN[0]} to={sujet} kind="base" />, gh: null },
    {
      label: 'Afrique',
      val: signed(v.afrique),
      seg: <Seg from={sujet} to={a1} kind={v.afrique <= 0 ? 'gain' : 'cost'} />,
      gh: ghost ? <Seg ghost from={sujet} to={g1} kind="gain" /> : null,
      tone: v.afrique > 0 ? 'text-alert' : 'text-accent-ink',
    },
    {
      label: 'Inde',
      val: signed(v.inde),
      seg: <Seg from={a1} to={a1 + v.inde} kind={v.inde <= 0 ? 'gain' : 'cost'} />,
      gh: ghost ? <Seg ghost from={g1} to={g1 + ghost.inde} kind="gain" /> : null,
      tone: v.inde > 0 ? 'text-alert' : 'text-accent-ink',
    },
    {
      label: 'Budget simulé',
      val: num(v.total),
      seg: <Seg from={DOMAIN[0]} to={v.total} kind="total" />,
      gh: ghost ? <Seg ghost from={DOMAIN[0]} to={ghost.total} kind="total" /> : null,
      strong: true,
    },
  ]
  const h = compact ? 'h-[22px]' : 'h-[26px]'
  return (
    <div>
      <div className="relative">
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.label} className="grid grid-cols-[96px_1fr_60px] items-center gap-3">
              <span className={`text-[13px] ${r.strong ? 'font-semibold text-ink' : 'text-ink-2'}`}>{r.label}</span>
              <div className={`relative ${h}`}>
                {r.gh}
                {r.seg}
              </div>
              <span className={`text-right text-[13px] tnum ${r.strong ? 'font-semibold text-ink' : r.tone ?? 'text-ink-2'}`}>{r.val}</span>
            </div>
          ))}
        </div>
        {/* plafond */}
        <div className="pointer-events-none absolute inset-y-[-6px] left-[108px] right-[72px]">
          <div className="absolute inset-y-0 w-0 border-l border-dashed border-ink/40" style={{ left: `${X(plafond)}%` }} />
        </div>
      </div>
      <div className="mt-2 grid grid-cols-[96px_1fr_60px] gap-3 text-[11px] text-faint">
        <span />
        <div className="relative h-4">
          {!compact && <span className="absolute left-0">axe à partir de {num(DOMAIN[0], 1)} M€</span>}
          <span className="absolute -translate-x-1/2 whitespace-nowrap font-medium text-ink-2" style={{ left: `${X(plafond)}%` }}>
            plafond {num(plafond, 0)}
          </span>
        </div>
        <span className="text-right">M€</span>
      </div>
    </div>
  )
}
