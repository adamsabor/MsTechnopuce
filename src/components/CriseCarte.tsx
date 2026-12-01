import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { useSim } from '../store'
import { useCrise } from '../ia/store'
import { POINTS } from '../ia/corpus'
import { finDe, positionPoint } from '../schemaAfrique'
import { int } from '../format'
import type { LonLat } from '../geo'
import { MapCanvas, type Visible, type Vue } from './MapCanvas'

const VISIBLE: Visible = {
  mer: true,
  air: true,
  route: true,
  sites: true,
  pays: true,
  vehicules: true,
}
/** Délai entre deux tronçons touchés : la crise se propage dans l'ordre du parcours du réseau. */
const PAS = 420

/** Zone du réseau concernée par chaque risque, avant toute analyse. */
const VUE_RISQUE: Record<string, Vue> = {
  R1: 'afrique',
  R3: 'afrique',
  R8: 'afrique',
  R9: 'afrique',
  R4: 'inde',
  R10: 'inde',
}

const nom = (id: string) => POINTS.find((p) => p.id === id)?.nom ?? id

/**
 * Carte de la salle de crise : le réseau au repos, puis les points touchés en rouge et la propagation
 * tronçon par tronçon vers l'aval (parcours du réseau calculé par le code, pas par le modèle).
 */
export default function CriseCarte({ className = 'h-[340px]', risque }: { className?: string; risque?: string }) {
  const leviers = useSim((s) => s.leviers)
  const r = useCrise((s) => s.resultat)
  const p = useCrise((s) => s.propagation)
  const etape = useCrise((s) => s.etape)

  const points = useMemo(
    () =>
      (r?.points_touches ?? [])
        .map((id) => ({
          at: positionPoint(id),
          texte: `Point touché · ${nom(id)}`,
        }))
        .filter((x): x is { at: LonLat; texte: string } => !!x.at),
    [r],
  )
  const flux = p?.flux ?? []
  const [n, setN] = useState(0)
  const [tour, setTour] = useState(0)
  useEffect(() => {
    setN(0)
    if (!flux.length) return
    let k = 0
    const t = setInterval(() => {
      k += 1
      setN(k)
      if (k >= flux.length) clearInterval(t)
    }, PAS)
    return () => clearInterval(t)
  }, [flux.length, r, tour])

  const actif = points.length > 0
  // Cadre : points touchés et destinations en aval, avec une marge.
  const cadre = useMemo<[[number, number], [number, number]] | undefined>(() => {
    if (!actif) return undefined
    const zone = [...points.map((x) => x.at), ...(p?.pays ?? []).map((x) => finDe(x.nom)).filter((x): x is LonLat => !!x)]
    const xs = zone.map((z) => z[0])
    const ys = zone.map((z) => z[1])
    const m = 5
    return [
      [Math.min(...xs) - m, Math.min(...ys) - m],
      [Math.max(...xs) + m, Math.max(...ys) + m],
    ]
  }, [actif, points, p])
  const fini = n >= flux.length
  const enCours = !['vide', 'fini', 'erreur'].includes(etape)

  return (
    <div className={`relative overflow-hidden rounded-[12px] border border-line bg-[#E4EAF2] ${className}`}>
      <MapCanvas
        leviers={leviers}
        schema="apres"
        visible={VISIBLE}
        vue={VUE_RISQUE[risque ?? ''] ?? 'monde'}
        selected={null}
        onSelect={() => {}}
        padRight={0}
        padLeft={0}
        padBottom={48}
        avoid={(w, h) => [
          { x: 0, y: h - 48, w, h: 48 },
          { x: w - 48, y: 0, w: 48, h: 44 },
        ]}
        choc={null}
        reference={null}
        crise={actif ? { points, flux: flux.slice(0, n) } : null}
        cadre={cadre}
      />
      {actif && (
        <button
          onClick={() => setTour((t) => t + 1)}
          aria-label="Rejouer la propagation"
          title="Rejouer la propagation"
          className="absolute right-2.5 top-2.5 z-10 grid h-8 w-8 place-items-center rounded-[9px] bg-white text-ink-2 shadow-[0_0_0_1px_rgba(15,27,45,.08)] hover:text-ink"
        >
          <RotateCcw size={14} />
        </button>
      )}
      <div className="absolute inset-x-2.5 bottom-2.5 z-10 flex items-center justify-between gap-3 rounded-[9px] bg-white px-3.5 py-2 text-[12px] shadow-[0_0_0_1px_rgba(15,27,45,.06)]">
        <AnimatePresence mode="wait">
          <motion.span
            key={actif ? (fini ? 'fini' : 'cours') : enCours ? 'attente' : etape === 'fini' && r ? 'aucun' : 'repos'}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.16 }}
            className="flex items-center gap-2 text-ink-2"
          >
            <span className={`h-2 w-2 rounded-full ${actif ? 'bg-alert' : enCours ? 'animate-pulse bg-accent' : 'bg-faint'}`} />
            {actif ? (fini ? 'Propagation terminée' : 'Propagation en cours…') : enCours ? 'L’IA localise la crise…' : etape === 'fini' && r ? 'Aucun point du réseau touché directement' : 'Réseau au repos'}
            {actif && (
              <span className="text-faint tnum">
                {Math.min(n, flux.length)}/{flux.length} tronçons
              </span>
            )}
          </motion.span>
        </AnimatePresence>
        <span className="font-semibold text-ink tnum">{actif && p ? `${int(p.tonnes)} t/an exposées · ${p.pays.length} pays` : ''}</span>
      </div>
    </div>
  )
}
