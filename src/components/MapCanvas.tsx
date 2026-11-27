import { useEffect, useRef, useState } from 'react'
import maplibregl, { type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MapboxOverlay } from '@deck.gl/mapbox'
import { PathLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { TripsLayer } from '@deck.gl/geo-layers'
import type { PickingInfo } from '@deck.gl/core'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import worldUrl from 'world-atlas/countries-50m.json?url'
import { B, type Leviers } from '../engine'
import { flows, largeur, type Flow, type Couche } from '../flows'
import { ISO, PAYS_AF, SITES, VILLES_IN, norm, type LonLat, type Site } from '../geo'
import { int } from '../format'
import { place, type LabelOut, type Rect } from './labels'

export type Vue = 'monde' | 'afrique' | 'inde'
export type Visible = Record<'mer' | 'air' | 'sites' | 'pays', boolean>

const BOUNDS: Record<Vue, [[number, number], [number, number]]> = {
  monde: [[-14, -40], [126, 55]],
  afrique: [[-19, -36], [52, 37.5]],
  inde: [[67, 7.5], [94, 31.5]],
}

// Palette (accent unique pour la mer, ardoise pour l'air, gris pour la route)
type RGBA = [number, number, number, number]
const MER: RGBA = [27, 95, 193, 255]
const AIR: RGBA = [58, 71, 89, 255]
const ROUTE: RGBA = [124, 135, 150, 255]
const INK: RGBA = [15, 27, 45, 255]
const WHITE: RGBA = [255, 255, 255, 255]
const alpha = (c: RGBA, a: number): RGBA => [c[0], c[1], c[2], Math.round(a * 255)]
const COLOR = { mer: MER, air: AIR, route: ROUTE }

interface Dest {
  id: string
  name: string
  at: LonLat
  tonnes: number
}

const DESTS: Dest[] = [
  ...B.afrique.pays
    .filter((p) => PAYS_AF[norm(p.nom)])
    .map((p) => ({ id: `pays:${p.nom}`, name: p.nom, at: PAYS_AF[norm(p.nom)].at, tonnes: p.kg_an / 1000 })),
  ...B.inde.villes.map((v) => ({ id: `ville:${v.nom}`, name: v.nom, at: VILLES_IN[v.nom], tonnes: v.kg_an / 1000 })),
]

const SITE_R: Record<Site['kind'], number> = { usine: 7, gateway: 7.5, entrepot: 7.5, port: 5, aeroport: 5 }

const destR = (t: number) => 2.2 + Math.sqrt(t) * 0.42

/** Libellés candidats. Les pays « sur place » (Afrique du Sud, Congo) sont portés par leur gateway. */
const LABELS = [
  ...SITES.map((s) => ({ id: s.id, text: s.name, at: s.at, prio: 1000 + SITE_R[s.kind] * 10, site: true, r: SITE_R[s.kind] })),
  ...DESTS.filter((d) => !(d.id.startsWith('pays:') && PAYS_AF[norm(d.id.slice(5))].mode === 'local')).map((d) => ({
    id: d.id,
    text: d.name,
    at: d.at,
    prio: d.tonnes,
    site: false,
    r: destR(d.tonnes),
  })),
]

type Label = (typeof LABELS)[number]

const COUCHE_VISIBLE = (f: Flow, v: Visible) => {
  const c: Couche = f.couche
  if (c === 'pays') return v.pays && (f.mode === 'air' ? v.air : true)
  return v[c]
}

async function loadWorld() {
  const topo = (await (await fetch(worldUrl)).json()) as Topology<{ countries: GeometryCollection }>
  const fc = feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection
  const tonnage: Record<string, number> = {}
  for (const p of B.afrique.pays) tonnage[ISO[p.nom]] = p.kg_an / 1000
  tonnage[ISO.Inde] = B.inde.totaux.tonnes
  fc.features = fc.features
    .filter((f) => f.id !== '010')
    .map((f) => ({ ...f, properties: { ...(f.properties ?? {}), t: tonnage[String(f.id)] ?? 0 } }))
  return fc
}

function style(world: GeoJSON.FeatureCollection): StyleSpecification {
  return {
    version: 8,
    sources: { world: { type: 'geojson', data: world } },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': '#E8EDF3' } },
      { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': '#FFFFFF' } },
      {
        id: 'dest',
        type: 'fill',
        source: 'world',
        filter: ['>', ['get', 't'], 0],
        paint: {
          'fill-color': '#1B5FC1',
          'fill-opacity': ['interpolate', ['linear'], ['get', 't'], 0, 0.05, 120, 0.15, 433, 0.2],
        },
      },
      { id: 'borders', type: 'line', source: 'world', paint: { 'line-color': '#D5DBE3', 'line-width': 0.6 } },
    ],
  }
}

interface Props {
  leviers: Leviers
  visible: Visible
  vue: Vue
  selected: string | null
  onSelect: (id: string | null) => void
  /** Marge à droite (tiroir ouvert). */
  padRight: number
  padLeft: number
  /** Zones occupées par les panneaux, en px dans le conteneur (W, H → rectangles). */
  avoid: (w: number, h: number) => Rect[]
}

export function MapCanvas({ leviers, visible, vue, selected, onSelect, padRight, padLeft, avoid }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const overlay = useRef<MapboxOverlay | null>(null)
  const [ready, setReady] = useState(false)
  const st = useRef({ flows: flows(leviers), visible, selected, onSelect, avoid, moved: true })
  st.current.visible = visible
  st.current.selected = selected
  st.current.onSelect = onSelect
  if (st.current.avoid !== avoid) st.current.moved = true
  st.current.avoid = avoid

  // Recalcul des tonnages quand un levier bouge.
  useEffect(() => {
    st.current.flows = flows(leviers)
  }, [leviers])

  // Création de la carte et boucle d'animation.
  useEffect(() => {
    let raf = 0
    let dead = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    ;(async () => {
      const [world] = await Promise.all([
        loadWorld(),
        document.fonts.load('600 12px Inter'),
        document.fonts.load('500 12px Inter'),
      ])
      if (dead || !el.current) return
      const m = new maplibregl.Map({
        container: el.current,
        style: style(world),
        bounds: BOUNDS.monde,
        fitBoundsOptions: { padding: 32 },
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        minZoom: 1.6,
        maxZoom: 7,
      })
      m.touchZoomRotate.disableRotation()
      map.current = m

      const ov = new MapboxOverlay({
        interleaved: false,
        layers: [],
        getCursor: ({ isHovering, isDragging }) => (isDragging ? 'grabbing' : isHovering ? 'pointer' : 'grab'),
        onClick: (info: PickingInfo) => {
          const o = info.object as any
          if (!o) return st.current.onSelect(null)
          st.current.onSelect(o.to ?? o.id)
        },
        getTooltip: ({ object, layer }: PickingInfo) => {
          if (!object || !layer) return null
          const o = object as any
          let html = ''
          if (layer.id === 'flows') {
            const f = o as Flow
            const mode = f.mode === 'mer' ? 'Mer' : f.mode === 'air' ? 'Avion' : 'Route'
            html = `<div style="font-weight:600">${mode} · ${int(f.tonnes)} t / an</div><div style="color:#6B7685">${label(f.from)} → ${label(f.to)}</div>`
          } else if (layer.id === 'sites') html = `<div style="font-weight:600">${o.name}</div>`
          else if (layer.id === 'dests') html = `<div style="font-weight:600">${o.name}</div><div style="color:#6B7685">${int(o.tonnes)} t / an</div>`
          else return null
          return {
            html,
            style: {
              background: '#fff',
              color: '#0F1B2D',
              font: '12px/1.45 Inter, system-ui, sans-serif',
              padding: '8px 10px',
              borderRadius: '8px',
              border: '1px solid #E3E6EB',
              boxShadow: '0 4px 16px -8px rgba(15,27,45,.25)',
            },
          }
        },
      })
      m.addControl(ov as unknown as maplibregl.IControl)
      overlay.current = ov
      m.on('load', () => !dead && setReady(true))
      m.on('move', () => (st.current.moved = true))
      m.on('resize', () => (st.current.moved = true))

      const loop = (now: number) => {
        ov.setProps({ layers: layers(now, reduce) })
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    })()

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      overlay.current?.finalize()
      map.current?.remove()
      map.current = null
      overlay.current = null
    }
  }, [])

  // Couche « Pays » du fond de carte.
  useEffect(() => {
    if (!ready || !map.current) return
    map.current.setPaintProperty('dest', 'fill-opacity', visible.pays ? ['interpolate', ['linear'], ['get', 't'], 0, 0.05, 120, 0.15, 433, 0.2] : 0)
  }, [ready, visible.pays])

  // Vues prédéfinies (le tiroir ne recadre pas la carte : il la fait seulement glisser, voir plus bas).
  const pads = useRef({ padLeft, padRight })
  pads.current = { padLeft, padRight }
  useEffect(() => {
    if (!ready || !map.current) return
    map.current.fitBounds(BOUNDS[vue], {
      padding: { top: 72, bottom: 40, left: 40 + pads.current.padLeft, right: 40 + pads.current.padRight },
      duration: 900,
      essential: true,
    })
  }, [ready, vue])

  // Site sélectionné caché par le tiroir ou le panneau : on fait glisser la carte.
  useEffect(() => {
    const m = map.current
    if (!ready || !m || !selected) return
    const at = posOf(selected)
    if (!at) return
    const p = m.project(at as [number, number])
    const W = m.getContainer().clientWidth
    const H = m.getContainer().clientHeight
    const hidden = p.x > W - padRight - 48 || (p.x < padLeft + 80 && p.y > H - 360) || p.y < 72 || p.y > H - 40
    // Recentrage horizontal seulement : la latitude reste celle de la vue, le nord de la carte reste hors champ.
    if (hidden) m.easeTo({ center: [at[0], m.getCenter().lat], offset: [(padLeft - padRight) / 2, 0], duration: 500 })
  }, [ready, selected, padRight, padLeft])

  // Données dérivées, recalculées seulement quand les leviers, la visibilité ou la sélection changent
  // (deck.gl compare les tableaux par référence).
  const cache = useRef<{ key: string; byMode: Record<Flow['mode'], Flow[]>; labels: typeof LABELS; sel: { at: LonLat }[] } | null>(null)

  const lab = useRef<{ key: string; v: number; items: (LabelOut & { l: Label })[] }>({ key: '', v: 0, items: [] })

  // Construction des couches (appelée à chaque image).
  const layers = (now: number, reduce: boolean) => {
    const { flows: F, visible: V, selected: sel } = st.current
    const key = F.map((f) => f.tonnes.toFixed(2)).join() + JSON.stringify(V) + sel
    if (!cache.current || cache.current.key !== key) {
      const at = sel ? posOf(sel) : undefined
      cache.current = {
        key,
        byMode: { mer: F.filter((f) => f.mode === 'mer'), air: F.filter((f) => f.mode === 'air'), route: F.filter((f) => f.mode === 'route') },
        labels: LABELS.filter((l) => (l.site ? V.sites : V.pays)),
        sel: at ? [{ at }] : [],
      }
    }
    const C = cache.current
    const lkey = JSON.stringify(V)
    if (map.current && (st.current.moved || lab.current.key !== lkey)) {
      st.current.moved = false
      const m = map.current
      const W = m.getContainer().clientWidth
      const H = m.getContainer().clientHeight
      const proj = (p: LonLat): [number, number] => {
        const q = m.project(p as [number, number])
        return [q.x, q.y]
      }
      const cand = C.labels.map((l) => ({ id: l.id, text: l.text, px: proj(l.at), r: l.r, size: l.site ? 12.5 : 11, prio: l.prio, force: l.site }))
      const dots = [
        ...(V.sites ? SITES.map((s) => ({ px: proj(s.at), r: SITE_R[s.kind] })) : []),
        ...(V.pays ? DESTS.map((d) => ({ px: proj(d.at), r: destR(d.tonnes), soft: true })) : []),
      ]
      const res = place(cand, dots, st.current.avoid(W, H), W, H)
      const byId = Object.fromEntries(C.labels.map((l) => [l.id, l]))
      lab.current = { key: lkey, v: lab.current.v + 1, items: res.map((o) => ({ ...o, l: byId[o.id] })) }
    }
    const w = (f: Flow) => (COUCHE_VISIBLE(f, V) ? largeur(f.tonnes) : 0)
    const cycle = (period: number) => ((now % period) / period) * 1400
    const trips = (mode: Flow['mode'], period: number, trail: number) =>
      new TripsLayer<Flow>({
        id: `trips-${mode}`,
        data: C.byMode[mode],
        getPath: (f) => f.path as any,
        getTimestamps: (f) => f.ts,
        getColor: COLOR[mode],
        getWidth: w,
        widthUnits: 'pixels',
        capRounded: true,
        jointRounded: true,
        fadeTrail: true,
        trailLength: trail,
        currentTime: cycle(period),
        visible: !reduce,
        updateTriggers: { getWidth: key },
        transitions: { getWidth: 220 },
      })

    return [
      new PathLayer<Flow>({
        id: 'flows',
        data: F,
        getPath: (f) => f.path as any,
        getColor: (f) => alpha(COLOR[f.mode], f.mode === 'route' ? 0.45 : 0.3),
        getWidth: w,
        widthUnits: 'pixels',
        capRounded: true,
        jointRounded: true,
        pickable: true,
        autoHighlight: true,
        highlightColor: [27, 95, 193, 90],
        updateTriggers: { getWidth: key },
        transitions: { getWidth: 220 },
      }),
      trips('route', 4200, 320),
      trips('air', 3600, 300),
      trips('mer', 9000, 380),
      new ScatterplotLayer<Dest>({
        id: 'dests',
        data: DESTS,
        visible: V.pays,
        getPosition: (d) => d.at,
        getRadius: (d) => destR(d.tonnes),
        radiusUnits: 'pixels',
        getFillColor: alpha(MER, 0.85),
        getLineColor: WHITE,
        lineWidthUnits: 'pixels',
        getLineWidth: 1.25,
        stroked: true,
        pickable: true,
      }),
      new ScatterplotLayer<Site>({
        id: 'sites',
        data: SITES,
        visible: V.sites,
        getPosition: (s) => s.at,
        getRadius: (s) => SITE_R[s.kind],
        radiusUnits: 'pixels',
        getFillColor: (s) => (s.kind === 'usine' ? INK : s.kind === 'entrepot' ? MER : WHITE),
        getLineColor: (s) => (s.kind === 'gateway' ? MER : s.kind === 'usine' || s.kind === 'entrepot' ? WHITE : INK),
        getLineWidth: (s) => (s.kind === 'gateway' ? 2.5 : 1.75),
        lineWidthUnits: 'pixels',
        stroked: true,
        pickable: true,
      }),
      new ScatterplotLayer<{ at: LonLat }>({
        id: 'selection',
        data: C.sel,
        getPosition: (d) => d.at,
        getRadius: 14,
        radiusUnits: 'pixels',
        filled: false,
        stroked: true,
        getLineColor: MER,
        getLineWidth: 2,
        lineWidthUnits: 'pixels',
      }),
      new TextLayer<LabelOut & { l: Label }>({
        id: 'labels',
        data: lab.current.items,
        getPosition: (d) => d.l.at,
        getText: (d) => d.l.text,
        getSize: (d) => (d.l.site ? 12.5 : 11),
        getColor: (d) => (d.l.site ? INK : [58, 71, 89, 255]),
        getTextAnchor: (d) => d.anchor,
        getAlignmentBaseline: (d) => d.baseline,
        getPixelOffset: (d) => d.offset,
        fontFamily: 'Inter, system-ui, sans-serif',
        fontWeight: 600,
        characterSet: 'auto',
        fontSettings: { sdf: true, fontSize: 64, buffer: 6, radius: 12, cutoff: 0.25 },
        outlineWidth: 5,
        outlineColor: [255, 255, 255, 235],
        updateTriggers: { getPosition: lab.current.v, getText: lab.current.v, getTextAnchor: lab.current.v, getAlignmentBaseline: lab.current.v, getPixelOffset: lab.current.v },
      }),
    ]
  }

  return (
    <div className="absolute inset-0">
      <div ref={el} className="h-full w-full" />
      {!ready && <div className="absolute inset-0 grid place-items-center bg-[#E8EDF3] text-[13px] text-muted">Chargement du fond de carte…</div>}
    </div>
  )
}

function label(id: string) {
  if (id.startsWith('pays:')) return id.slice(5)
  if (id.startsWith('ville:')) return id.slice(6)
  return SITES.find((s) => s.id === id)?.name ?? id
}

function posOf(id: string): LonLat | undefined {
  const s = SITES.find((x) => x.id === id)
  if (s) return s.at
  return DESTS.find((d) => d.id === id)?.at
}
