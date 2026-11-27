import { useState } from 'react'

export interface Marker {
  at: number
  label: string
  tone?: 'alert' | 'muted'
}

interface Props {
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  /** Position verrouillée du dossier V9, affichée en filigrane. */
  baseline: number
  baselineLabel: string
  markers?: Marker[]
  format: (v: number) => string
  ariaLabel: string
  alert?: boolean
  /** Repères nommés sous la piste (ex. valeurs des scénarios) : remplacent les bornes. */
  ticks?: { at: number; label: string; actif?: boolean }[]
  /** Sans la ligne d'étiquette au-dessus de la piste. */
  compact?: boolean
}

/**
 * Curseur : input natif (clavier, flèches, Page↑/↓, Origine/Fin) sous un rendu dessiné.
 * Double-clic : retour à la valeur du dossier.
 */
export function Slider({ value, min, max, step, onChange, baseline, baselineLabel, markers = [], format, ariaLabel, alert, ticks, compact }: Props) {
  const [drag, setDrag] = useState(false)
  const pos = (v: number) => ((v - min) / (max - min)) * 100
  const p = pos(value)
  const pb = pos(baseline)
  const fill = alert ? 'var(--color-alert)' : 'var(--color-accent)'

  return (
    <div className="select-none">
      {/* étiquettes au-dessus : baseline */}
      <div className={`relative h-5 ${compact ? 'hidden' : ''}`}>
        <span
          className="absolute -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-faint transition-opacity duration-200"
          style={{ left: `${pb}%`, opacity: Math.abs(p - pb) < 1 ? 0 : 1 }}
        >
          {baselineLabel}
        </span>
      </div>

      <div className="relative h-8" onDoubleClick={() => onChange(baseline)}>
        {/* piste */}
        <div className="absolute inset-x-0 top-1/2 h-[6px] -translate-y-1/2 rounded-full bg-track" />
        {/* remplissage */}
        <div
          className="absolute left-0 top-1/2 h-[6px] -translate-y-1/2 rounded-full"
          style={{ width: `${p}%`, background: fill, transition: drag ? 'none' : 'width 180ms ease-out, background 200ms' }}
        />
        {/* repères */}
        {markers.map((m) => (
          <div
            key={m.label}
            className="absolute top-1/2 h-[14px] w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${pos(m.at)}%`, background: m.tone === 'alert' ? 'var(--color-alert)' : 'var(--color-faint)' }}
          />
        ))}
        {ticks?.map((t) => (
          <div key={t.label} className="absolute top-1/2 h-[10px] w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-faint/70" style={{ left: `${pos(t.at)}%` }} />
        ))}
        {/* filigrane baseline */}
        <div
          className="absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-faint/70 bg-white/60"
          style={{ left: `${pb}%` }}
        />
        {/* poignée */}
        <div
          className="pointer-events-none absolute top-1/2 h-[22px] w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white"
          style={{
            left: `${p}%`,
            borderColor: fill,
            boxShadow: drag ? '0 0 0 6px rgba(27,95,193,0.12), 0 2px 6px rgba(15,27,45,0.18)' : '0 1px 3px rgba(15,27,45,0.2)',
            transition: drag ? 'box-shadow 150ms' : 'left 180ms ease-out, box-shadow 150ms, border-color 200ms',
          }}
        />
        <input
          type="range"
          className="range-input"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={ariaLabel}
          aria-valuetext={format(value)}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerDown={() => setDrag(true)}
          onPointerUp={() => setDrag(false)}
          onPointerCancel={() => setDrag(false)}
          onBlur={() => setDrag(false)}
        />
      </div>

      {/* graduations sous la piste */}
      {ticks ? (
        <div className="relative mt-0.5 h-4 text-[10.5px] text-faint">
          {ticks.map((t) => {
            const x = pos(t.at)
            const cls = x < 8 ? '' : x > 92 ? '-translate-x-full' : '-translate-x-1/2'
            return (
              <button
                key={t.label}
                type="button"
                onClick={() => onChange(t.at)}
                className={`absolute whitespace-nowrap hover:text-ink-2 ${cls} ${t.actif ? 'font-semibold text-ink-2' : ''}`}
                style={{ left: `${x}%` }}
              >
                {t.label}
              </button>
            )
          })}
        </div>
      ) : (
      <div className="relative mt-1 h-4 text-[11px] text-faint tnum">
        <span className="absolute left-0">{format(min)}</span>
        <span className="absolute right-0">{format(max)}</span>
        {markers.map((m) => (
          <span
            key={m.label}
            className={`absolute -translate-x-1/2 whitespace-nowrap font-medium ${m.tone === 'alert' ? 'text-alert' : 'text-muted'}`}
            style={{ left: `${pos(m.at)}%` }}
          >
            {m.label}
          </span>
        ))}
      </div>
      )}
    </div>
  )
}
