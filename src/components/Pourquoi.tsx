import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useSim } from '../store'
import { NOM_LEVIER, leviersEnJeu, pourquoi, type PourquoiId } from '../provenance'
import { OriginBadge } from './OriginBadge'
import type { Leviers } from '../engine'

/**
 * Chiffre cliquable : ouvre le panneau « D'où vient ce chiffre ? ». Au survol, une étiquette discrète
 * « Voir le calcul » apparaît sous le chiffre.
 */
export function Explicable({
  id,
  l,
  children,
  className = '',
  etiquette = 'Voir le calcul',
}: {
  id: PourquoiId
  /** Réglage à expliquer (par défaut : les leviers courants). */
  l?: Leviers
  children: React.ReactNode
  className?: string
  etiquette?: string
}) {
  const set = useSim((s) => s.setPourquoi)
  return (
    <button
      type="button"
      onClick={(e) => (e.stopPropagation(), set(id, l))}
      aria-label={`D’où vient ce chiffre ? ${etiquette}`}
      className={`group/ex relative inline-flex cursor-pointer items-end rounded-[6px] text-left outline-none focus-visible:ring-2 focus-visible:ring-accent/30 ${className}`}
    >
      {children}
      <span className="pointer-events-none absolute left-0 top-full z-20 mt-0.5 whitespace-nowrap rounded-[5px] bg-ink px-1.5 py-[2px] text-[10.5px] font-medium tracking-normal text-white opacity-0 transition-opacity duration-150 group-hover/ex:opacity-100 group-focus-visible/ex:opacity-100">
        {etiquette} →
      </span>
    </button>
  )
}

/** Panneau latéral : calcul pas à pas, règle, source et leviers d'un chiffre clé. */
export function PourquoiPanel() {
  const id = useSim((s) => s.pourquoi)
  const set = useSim((s) => s.setPourquoi)
  const courant = useSim((s) => s.leviers)
  const fixe = useSim((s) => s.pourquoiL)
  const l = fixe ?? courant
  const retablir = useSim((s) => s.retablir)

  useEffect(() => {
    if (!id) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (e.stopPropagation(), set(null))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [id, set])

  const p = id ? pourquoi(id, l) : null
  const enJeu = p ? leviersEnJeu(p, l) : []

  return (
    <AnimatePresence>
      {p && (
        <>
          <motion.div
            key="voile"
            className="fixed inset-0 z-[70] bg-ink/10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => set(null)}
          />
          <motion.aside
            key="panneau"
            role="dialog"
            aria-label={`D’où vient ce chiffre : ${p.titre}`}
            className="fixed right-0 top-0 z-[71] flex h-full w-full max-w-[440px] flex-col border-l border-line bg-white shadow-[-12px_0_40px_-24px_rgba(15,27,45,.35)]"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <div className="flex items-center justify-between border-b border-line-soft px-7 py-4">
              <span className="eyebrow">D’où vient ce chiffre</span>
              <button onClick={() => set(null)} aria-label="Fermer" className="rounded-md p-1.5 text-muted hover:bg-line-soft hover:text-ink">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-7 py-6">
              <h2 className="text-[15px] font-semibold text-ink">{p.titre}</h2>
              <div className="mt-3 flex items-end gap-2">
                <span className="font-display text-[48px] font-semibold leading-none tracking-[-0.03em] text-ink tnum">{p.valeur}</span>
                <OriginBadge o={p.o} className="mb-1.5" />
              </div>
              <div className="mt-1 text-[13px] text-muted">{p.unite}</div>
              <p className="mt-4 text-[13.5px] leading-relaxed text-ink-2">{p.resume}</p>

              <h3 className="eyebrow mt-7">Le calcul</h3>
              <ol className="mt-3">
                {p.lignes.map((x, k) => (
                  <motion.li
                    key={x.k}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: 0.05 + k * 0.04 }}
                    className={`py-2 ${x.total ? 'mt-1 border-t border-ink/70 pt-3' : 'border-b border-line-soft'}`}
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <span className={`text-[13px] ${x.total ? 'font-semibold text-ink' : 'text-ink-2'}`}>{x.k}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className={`text-[13.5px] tnum ${x.total ? 'font-semibold text-ink' : 'text-ink'}`}>{x.v}</span>
                        <OriginBadge o={x.o} />
                      </span>
                    </div>
                    {x.d && <div className="mt-0.5 text-[11.5px] leading-snug text-faint">{x.d}</div>}
                  </motion.li>
                ))}
              </ol>

              <h3 className="eyebrow mt-7">La règle</h3>
              <p className="mt-2 rounded-[10px] bg-line-soft px-4 py-3 text-[13px] leading-relaxed text-ink-2">{p.regle}</p>

              {p.leviers.length > 0 && (
                <>
                  <h3 className="eyebrow mt-7">Ce qui le fait bouger</h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {p.leviers.map((k) => (
                      <span
                        key={k}
                        className={`rounded-full border px-2.5 py-[3px] text-[11.5px] ${enJeu.includes(k) ? 'border-accent-line bg-accent-soft font-semibold text-accent-ink' : 'border-line text-ink-2'}`}
                      >
                        {NOM_LEVIER[k]}
                      </span>
                    ))}
                  </div>
                  {enJeu.length > 0 && <p className="mt-2 text-[11.5px] text-accent-ink">En bleu : les curseurs que vous avez déplacés.</p>}
                </>
              )}

              {p.ecart && (
                <div className="mt-6 rounded-[10px] border border-accent-line bg-accent-soft px-4 py-3">
                  <p className="text-[12.5px] leading-relaxed text-accent-ink">{p.ecart}</p>
                  <button onClick={retablir} className="mt-2 text-[12px] font-semibold text-accent-ink underline-offset-2 hover:underline">
                    Revenir aux valeurs du scénario
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-line-soft px-7 py-4 text-[11.5px] leading-relaxed text-muted">
              <span className="font-semibold text-ink-2">Source · </span>
              {p.source}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
