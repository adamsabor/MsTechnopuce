import { motion } from 'framer-motion'
import { num } from '../format'
import { DOMAIN } from './Bridge'

export interface RunwayPoint {
  id: string
  label: string
  value: number
}

const X = (v: number) => ((v - DOMAIN[0]) / (DOMAIN[1] - DOMAIN[0])) * 100

/** Fourchette des scénarios sur une règle en M€, avec le plafond. */
export function Runway({ points, active, plafond, onPick }: { points: RunwayPoint[]; active: string; plafond: number; onPick: (id: string) => void }) {
  const vals = points.map((p) => p.value)
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const act = points.find((p) => p.id === active) ?? points[0]
  return (
    <div className="relative pt-7 pb-12">
      {/* plafond : étiquette au-dessus */}
      <div className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-ink-2" style={{ left: `${X(plafond)}%` }}>
        Plafond {num(plafond, 0)} M€
      </div>
      <div className="relative h-[10px]">
        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-track" />
        {/* zone au-delà du plafond */}
        <div
          className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-alert/35"
          style={{ left: `${X(plafond)}%`, right: 0 }}
        />
        {/* fourchette */}
        <div
          className="absolute top-1/2 h-[10px] -translate-y-1/2 rounded-full bg-accent-soft ring-1 ring-accent-line"
          style={{ left: `${X(lo)}%`, width: `${X(hi) - X(lo)}%` }}
        />
        {/* plafond */}
        <div className="absolute top-[-14px] h-[38px] w-0 border-l border-dashed border-ink/45" style={{ left: `${X(plafond)}%` }} />
        {points.map((p) => {
          const over = p.value > plafond
          const on = p.id === act.id
          return (
            <button
              key={p.id}
              onClick={() => onPick(p.id)}
              aria-label={`${p.label} : ${num(p.value)} M€`}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 p-2"
              style={{ left: `${X(p.value)}%` }}
            >
              <span
                className={`block h-[10px] w-[10px] rounded-full border-2 bg-white transition-transform duration-200 ${on ? 'scale-0' : 'scale-100'}`}
                style={{ borderColor: over ? 'var(--color-alert)' : 'var(--color-ink-2)' }}
              />
            </button>
          )
        })}
        <motion.div
          className="pointer-events-none absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white"
          animate={{ left: `${X(act.value)}%`, backgroundColor: act.value > plafond ? '#b42318' : '#1b5fc1' }}
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          style={{ boxShadow: '0 1px 4px rgba(15,27,45,.28)' }}
        />
      </div>
      {points.map((p) => {
        // Étiquettes proches (moins de 18 % de la règle) : on les écarte, la gauche alignée à droite, la droite à gauche.
        const proche = (q: RunwayPoint) => q.id !== p.id && Math.abs(X(q.value) - X(p.value)) < 18
        const voisinDroite = points.some((q) => proche(q) && q.value > p.value)
        const voisinGauche = points.some((q) => proche(q) && q.value < p.value)
        const ancre = voisinDroite && !voisinGauche ? '-translate-x-full pr-1 text-right' : voisinGauche && !voisinDroite ? 'pl-1 text-left' : '-translate-x-1/2 text-center'
        return (
        <button
          key={p.id}
          onClick={() => onPick(p.id)}
          className={`absolute top-[46px] ${ancre}`}
          style={{ left: `${X(p.value)}%` }}
        >
          <div className={`text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors duration-200 ${p.id === act.id ? 'text-ink' : 'text-faint'}`}>
            {p.label}
          </div>
          <div className={`text-[13px] tnum transition-colors duration-200 ${p.id === act.id ? 'text-ink' : 'text-muted'}`}>{num(p.value)}</div>
        </button>
        )
      })}
    </div>
  )
}
