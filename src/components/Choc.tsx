/** Briques du simulateur de choc : saisie d'un paramètre et frise des 52 semaines. */
import { useEffect, useRef, useState } from 'react'
import { cumul, type Impact, type ParamDef, type RiskId } from '../disruption'
import { OriginBadge } from './OriginBadge'

export const fmtParam = (d: ParamDef, v: number) => (d.id === 'debut' ? `S${v}` : d.unit === '%' ? `${d.id === 'baisse_euro' ? '−' : '+'}${v} %` : `${v} ${d.unit}`)

/** Puce de paramètre : vide = « à fixer », cliquer pour saisir, Entrée pour confirmer. */
export function ParamChip({ d, v, lu, onSet }: { d: ParamDef; v: number | null; lu: boolean; onSet: (v: number | null) => void }) {
  const [edit, setEdit] = useState(false)
  const [txt, setTxt] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (edit) {
      setTxt(v == null ? '' : String(v))
      setTimeout(() => ref.current?.select(), 0)
    }
  }, [edit, v])
  const commit = () => {
    const n = Number(txt.replace(',', '.'))
    if (txt.trim() === '') onSet(null)
    else if (Number.isFinite(n)) onSet(Math.min(d.max, Math.max(d.min, Math.round(n / d.step) * d.step)))
    setEdit(false)
  }
  const empty = v == null
  return (
    <div
      className={`group inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-[10px] border pl-3 pr-2 text-[13px] transition-colors duration-150 ${
        empty ? 'border-dashed border-alert/50 bg-alert-soft/60' : 'border-line bg-white'
      } ${edit ? '!border-accent ring-2 ring-accent/15' : ''}`}
    >
      <span className="text-muted">{d.label}</span>
      {edit ? (
        <span className="inline-flex items-center gap-1">
          <input
            ref={ref}
            value={txt}
            inputMode="decimal"
            onChange={(e) => setTxt(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') setEdit(false)
              e.stopPropagation()
            }}
            className="w-14 rounded-md bg-line-soft px-1.5 py-0.5 text-right font-semibold text-ink outline-none tnum"
            aria-label={`${d.label} (${d.unit}, ${d.min} à ${d.max})`}
          />
          <span className="text-muted">{d.unit === 'semaine' ? '' : d.unit}</span>
        </span>
      ) : (
        <button
          onClick={() => setEdit(true)}
          className={`rounded-md px-1 font-semibold tnum ${empty ? 'text-alert' : 'text-ink'} hover:bg-line-soft`}
          aria-label={`Modifier ${d.label}`}
        >
          {empty ? '[à fixer]' : fmtParam(d, v)}
        </button>
      )}
      {!empty && <OriginBadge o="SIM" />}
      {!empty && lu && <span className="text-[10.5px] text-faint">lu</span>}
    </div>
  )
}

/** Frise 52 semaines : fenêtre du choc et coût cumulé de chaque plan. */
export function Frise({ i, plan, risk }: { i: Impact; plan: string; risk: RiskId }) {
  const W = 1040
  const H = 180
  const top = 22
  const band = 34
  const x = (w: number) => ((w - 1) / 52) * W
  const chiffres = i.plans.filter((p) => p.cout != null)
  const max = Math.max(...chiffres.map((p) => p.cout!), 1e-6)
  const yc = (v: number) => H - 6 - (v / max) * (H - top - band - 18)
  const path = (c: number) =>
    cumul(i, c)
      .map((v, k) => `${k ? 'L' : 'M'}${x(k + 1) + W / 104},${yc(v)}`)
      .join(' ')
  const ctrl = risk === 'R7' ? Math.min(i.fin, i.debut + 12) : null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Choc de la semaine ${i.debut} à ${i.fin}`}>
      {Array.from({ length: 52 }, (_, k) => {
        const w = k + 1
        const on = w >= i.debut && w <= i.fin
        return (
          <rect key={w} x={x(w) + 1} y={top} width={W / 52 - 2} height={band} rx={3} fill={on ? 'rgba(180,35,24,0.14)' : '#EEF0F3'} stroke={on ? 'rgba(180,35,24,0.35)' : 'none'} />
        )
      })}
      {[1, 13, 26, 39, 52].map((w) => (
        <text key={w} x={x(w) + W / 104} y={14} textAnchor="middle" fontSize="11" fill="#9AA3B0" fontFamily="Inter">
          S{w}
        </text>
      ))}
      {ctrl && (
        <g>
          <line x1={x(ctrl) + W / 52} x2={x(ctrl) + W / 52} y1={top - 4} y2={top + band + 4} stroke="#1B5FC1" strokeWidth="2" />
          <text x={x(ctrl) + W / 52 + 5} y={top + band - 6} fontSize="11" fill="#154C9C" fontFamily="Inter" fontWeight="600">
            contrôle €/kg
          </text>
        </g>
      )}
      <line x1={0} x2={W} y1={H - 6} y2={H - 6} stroke="#E3E6EB" />
      {chiffres.map((p) => (
        <path
          key={p.id}
          d={path(p.cout!)}
          fill="none"
          stroke={p.id === plan ? '#1B5FC1' : '#9AA3B0'}
          strokeWidth={p.id === plan ? 2.5 : 1.5}
          strokeDasharray={p.id === plan ? undefined : '4 4'}
          style={{ transition: 'stroke 200ms' }}
        />
      ))}
    </svg>
  )
}
