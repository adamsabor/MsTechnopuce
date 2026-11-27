import { motion } from 'framer-motion'

interface Opt<T extends string> {
  id: T
  label: string
  hint?: string
}

/** Contrôle segmenté avec pastille glissante. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
}: {
  options: Opt<T>[]
  value: T
  onChange: (v: T) => void
  layoutId: string
  size?: 'sm' | 'md'
}) {
  const pad = size === 'sm' ? 'h-7 px-3 text-[12px]' : 'h-8 px-3.5 text-[13px]'
  return (
    <div role="tablist" className="inline-flex items-center gap-0.5 rounded-[10px] bg-track/80 p-[3px]">
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.id)}
            className={`relative inline-flex items-center gap-2 rounded-[8px] font-medium transition-colors duration-150 ${pad} ${
              on ? 'text-ink' : 'text-muted hover:text-ink-2'
            }`}
          >
            {on && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-[8px] bg-white"
                style={{ boxShadow: '0 1px 2px rgba(15,27,45,.08), 0 0 0 1px rgba(15,27,45,.04)' }}
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative whitespace-nowrap">{o.label}</span>
            {o.hint && (
              <kbd className="relative hidden rounded border border-line bg-white/70 px-1 font-sans text-[10px] font-medium leading-[14px] text-faint lg:inline">
                {o.hint}
              </kbd>
            )}
          </button>
        )
      })}
    </div>
  )
}
