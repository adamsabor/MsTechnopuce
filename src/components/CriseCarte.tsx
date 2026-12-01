import { useEffect, useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useSim } from '../store'
import { useCrise } from '../ia/store'
import { POINTS } from '../ia/corpus'
import { finDe, positionPoint } from '../schemaAfrique'
import { int } from '../format'
import type { LonLat } from '../geo'
import { MapCanvas, type Visible, type Vue } from './MapCanvas'

const VISIBLE: Visible = { mer: true, air: true, route: true, sites: true, pays: true, vehicules: true }
/** Délai entre deux tronçons touchés : la crise se propage dans l'ordre du parcours du réseau. */
const PAS = 420

const nom = (id: string) => POINTS.find((p) => p.id === id)?.nom ?? id

/** Vue la plus serrée qui contient les points touchés. */
function vueDe(pts: LonLat[]): Vue {
  if (pts.every(([x, y]) => x >= -20 && x <= 55 && y >= -36 && y <= 40)) return 'afrique'
  if (pts.every(([x, y]) => x >= 66 && x <= 95 && y >= 7 && y <= 32)) return 'inde'
  return 'monde'
}

/**
 * Mini-carte de la crise analysée : points touchés en rouge, puis propagation tronçon par tronçon
 * vers les destinations en aval (parcours du réseau calculé par le code, pas par le modèle).
 */
export default function CriseCarte() {
  const leviers = useSim((s) => s.leviers)
  const r = useCrise((s) => s.resultat)
  const p = useCrise((s) => s.propagation)

  const points = useMemo(
    () =>
      (r?.points_touches ?? [])
        .map((id) => ({ at: positionPoint(id), texte: `Point touché · ${nom(id)}` }))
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

  if (!points.length) return null
  // Cadre : points touchés et destinations en aval, avec une marge.
  const zone = [...points.map((x) => x.at), ...(p?.pays ?? []).map((x) => finDe(x.nom)).filter((x): x is LonLat => !!x)]
  const xs = zone.map((z) => z[0])
  const ys = zone.map((z) => z[1])
  const m = 4
  const cadre: [[number, number], [number, number]] = [
    [Math.min(...xs) - m, Math.min(...ys) - m],
    [Math.max(...xs) + m, Math.max(...ys) + m],
  ]
  const vue = vueDe(points.map((x) => x.at))
  const fini = n >= flux.length

  return (
    <div className="relative h-[340px] overflow-hidden rounded-[12px] border border-line bg-[#E4EAF2]">
      <MapCanvas
        leviers={leviers}
        schema="apres"
        visible={VISIBLE}
        vue={vue}
        selected={null}
        onSelect={() => {}}
        padRight={0}
        padLeft={0}
        padBottom={44}
        avoid={(w, h) => [{ x: 0, y: h - 44, w, h: 44 }, { x: w - 48, y: 0, w: 48, h: 40 }]}
        choc={null}
        reference={null}
        crise={{ points, flux: flux.slice(0, n) }}
        cadre={cadre}
      />
      <div className="absolute right-2 top-2 z-10 flex gap-1">
        <button
          onClick={() => setTour((t) => t + 1)}
          aria-label="Rejouer la propagation"
          title="Rejouer la propagation"
          className="grid h-7 w-7 place-items-center rounded-[8px] bg-white text-ink-2 shadow-[0_0_0_1px_rgba(15,27,45,.08)] hover:text-ink"
        >
          <RotateCcw size={13} />
        </button>
      </div>
      <div className="absolute inset-x-2 bottom-2 z-10 flex items-center justify-between gap-3 rounded-[8px] bg-white px-3 py-1.5 text-[11.5px] shadow-[0_0_0_1px_rgba(15,27,45,.06)]">
        <span className="flex items-center gap-2 text-ink-2">
          <span className="h-2 w-2 rounded-full bg-alert" />
          {fini ? 'Propagation terminée' : 'Propagation en cours…'}
          <span className="text-faint tnum">
            {Math.min(n, flux.length)}/{flux.length} tronçons
          </span>
        </span>
        <span className="font-semibold text-ink tnum">{p ? `${int(p.tonnes)} t/an exposées` : ''}</span>
      </div>
    </div>
  )
}
