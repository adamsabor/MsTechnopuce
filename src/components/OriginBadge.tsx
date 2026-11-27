import { ORIGIN_LABEL, type Origin } from '../engine'

const SHORT: Record<Origin, string> = { S: 'S', M: 'M', H: 'H', C: 'C', N: 'n.c.', D: 'D', SIM: 'Simulateur', LLM: 'Modèle', HIST: 'Hist.' }

/** Origine d'un chiffre (S, M, H, C, D, n.c.) ou badge Simulateur. */
export function OriginBadge({ o, className = '' }: { o: Origin; className?: string }) {
  const sim = o === 'SIM'
  return (
    <span
      title={ORIGIN_LABEL[o]}
      aria-label={`Origine : ${ORIGIN_LABEL[o]}`}
      className={`inline-flex h-[18px] min-w-[18px] shrink-0 cursor-help items-center justify-center rounded-[5px] border px-1 text-[10px] font-semibold leading-none tracking-wide ${
        sim ? 'border-accent-line bg-accent-soft text-accent-ink' : 'border-line bg-white text-muted'
      } ${className}`}
    >
      {SHORT[o]}
    </span>
  )
}

export function OriginLegend() {
  const items: Origin[] = ['S', 'M', 'H', 'C', 'D', 'N']
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted">
      <span className="eyebrow !text-[10px]">Origine des chiffres</span>
      {items.map((o) => (
        <span key={o} className="inline-flex items-center gap-1.5">
          <OriginBadge o={o} />
          {ORIGIN_LABEL[o]}
        </span>
      ))}
    </div>
  )
}
