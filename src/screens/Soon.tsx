import { motion } from 'framer-motion'

/** Écran prévu dans une phase suivante. */
export function Soon({ title, phase, lines }: { title: string; phase: number; lines: string[] }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="card grid min-h-[480px] place-items-center p-10"
    >
      <div className="max-w-md text-center">
        <div className="eyebrow">Phase {phase}</div>
        <h2 className="mt-2 font-display text-[28px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
        <ul className="mt-5 space-y-2 text-[14px] text-ink-2">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    </motion.section>
  )
}
