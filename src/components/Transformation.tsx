import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { B, LEVIERS_V9, budget, carbone } from '../engine'
import { flows } from '../flows'
import { int, num } from '../format'
import { AnimatedNumber } from './AnimatedNumber'
import { MapCanvas, type Visible, type Vue } from './MapCanvas'

const VISIBLE: Visible = { mer: true, air: true, route: true, sites: true, pays: true, vehicules: true }
const ATTENTE = 2400

/**
 * Présentation : le réseau d'aujourd'hui (envois directs en avion) se replie sur le nouveau schéma.
 * Les envois d'aujourd'hui restent en filigrane gris ; trois compteurs suivent la bascule.
 */
export default function Transformation({
  vue = 'monde',
  compteurs: avecCompteurs = true,
  className = 'h-[min(560px,62vh)]',
}: {
  vue?: Vue
  /** Compteurs envois, budget, CO2e en bas de carte. */
  compteurs?: boolean
  className?: string
} = {}) {
  const [apres, setApres] = useState(false)
  const [tour, setTour] = useState(0)
  useEffect(() => {
    setApres(false)
    const t = setTimeout(() => setApres(true), ATTENTE)
    return () => clearTimeout(t)
  }, [tour])

  const ref = useMemo(() => ({ nom: 'Aujourd’hui', flows: flows(LEVIERS_V9, 'avant'), memeReseau: false }), [])
  const b = budget(LEVIERS_V9)
  const c = carbone(LEVIERS_V9)
  const compteurs = [
    { k: 'Envois par an vers l’Afrique', v: apres ? B.afrique.totaux.envois_an_cible : B.afrique.totaux.envois_an_actuel, f: (x: number) => int(x) },
    { k: 'Budget, M€ par an', v: apres ? b.total : b.sujet, f: (x: number) => num(x) },
    { k: 'CO2e, kt par an', v: apres ? c.total / 1000 : c.avant / 1000, f: (x: number) => num(x, 1) },
  ]

  return (
    <div className={`relative overflow-hidden rounded-[12px] bg-[#E4EAF2] ${className}`}>
      <MapCanvas
        leviers={LEVIERS_V9}
        schema={apres ? 'apres' : 'avant'}
        visible={VISIBLE}
        vue={vue}
        selected={null}
        onSelect={() => {}}
        padRight={0}
        padLeft={0}
        padBottom={avecCompteurs ? 92 : 0}
        avoid={(w, h) => [...(avecCompteurs ? [{ x: 0, y: h - 92, w, h: 92 }] : []), { x: 0, y: 0, w: 280, h: 48 }]}
        choc={null}
        reference={apres ? ref : null}
        crise={null}
      />

      <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-[10px] bg-white px-3 py-1.5 shadow-[0_0_0_1px_rgba(15,27,45,.06),0_4px_16px_-10px_rgba(15,27,45,.3)]">
        <span className={`h-2 w-2 rounded-full transition-colors duration-200 ${apres ? 'bg-accent' : 'bg-ink'}`} />
        <AnimatePresence mode="wait">
          <motion.span
            key={String(apres)}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.18 }}
            className="text-[12.5px] font-semibold text-ink"
          >
            {apres ? 'Nouveau schéma · aujourd’hui en filigrane' : 'Aujourd’hui · envois directs en avion'}
          </motion.span>
        </AnimatePresence>
      </div>
      <button
        onClick={() => setTour((t) => t + 1)}
        className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[10px] bg-white px-3 py-1.5 text-[12px] font-medium text-ink-2 shadow-[0_0_0_1px_rgba(15,27,45,.06),0_4px_16px_-10px_rgba(15,27,45,.3)] hover:text-ink"
      >
        <RotateCcw size={13} /> Rejouer
      </button>

      {avecCompteurs && (
      <div className="absolute inset-x-3 bottom-3 z-10 grid grid-cols-3 gap-2">
        {compteurs.map((x) => (
          <div key={x.k} className="rounded-[10px] bg-white px-4 py-3 shadow-[0_0_0_1px_rgba(15,27,45,.06),0_6px_20px_-14px_rgba(15,27,45,.35)]">
            <div className="text-[11px] text-muted">{x.k}</div>
            <AnimatedNumber value={x.v} format={x.f} className={`mt-0.5 block font-display text-[26px] font-semibold leading-none tracking-[-0.03em] transition-colors duration-200 ${apres ? 'text-accent' : 'text-ink'}`} />
          </div>
        ))}
      </div>
      )}
    </div>
  )
}
