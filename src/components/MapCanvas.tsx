import { useEffect, useRef, useState } from 'react'
import maplibregl, { type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MapboxOverlay } from '@deck.gl/mapbox'
import { IconLayer, PathLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import type { PickingInfo } from '@deck.gl/core'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import worldUrl from 'world-atlas/countries-50m.json?url'
import { B, type Leviers } from '../engine'
import { flows, largeur, tirets, GEOMS, GEOMS_AVANT, type Flow, type Schema, type Tiret } from '../flows'
import { NOEUDS, SCHEMA_PAYS, finDe, gatewayDe, type Noeud } from '../schemaAfrique'
import { ISO, PAYS_AF, SITES, VILLES_IN, along, norm, type LonLat, type Site } from '../geo'
import { int } from '../format'
import { place, textWidth, type LabelOut, type Rect } from './labels'
import type { RiskId } from '../disruption'

export type Vue = 'monde' | 'afrique' | 'inde'
export type Visible = Record<'mer' | 'air' | 'route' | 'sites' | 'pays' | 'vehicules', boolean>
export interface ChocCarte {
  risk: RiskId
}

const BOUNDS: Record<Vue, [[number, number], [number, number]]> = {
  monde: [[-14, -40], [126, 55]],
  afrique: [[-19, -36], [52, 40]],
  inde: [[67, 7.5], [94, 31.5]],
}

type RGBA = [number, number, number, number]
const MER: RGBA = [27, 95, 193, 255]
const AIR: RGBA = [30, 41, 59, 255]
const ROUTE: RGBA = [100, 112, 130, 255]
const ALERT: RGBA = [180, 35, 24, 255]
const INK: RGBA = [15, 27, 45, 255]
const WHITE: RGBA = [255, 255, 255, 255]
const alpha = (c: RGBA, a: number): RGBA => [c[0], c[1], c[2], Math.round(a * 255)]
const COLOR = { mer: MER, air: AIR, route: ROUTE }

// ---------------------------------------------------------------------------
// Pictogrammes des véhicules (vue de dessus, orientés vers l'est, pivotés selon le cap)
// ---------------------------------------------------------------------------
const svg = (body: string, stroke: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="white" stroke="${stroke}" stroke-width="4.5"/>${body}</svg>`,
  )}`
const ICONS = {
  mer: {
    id: 'mer',
    url: svg(
      '<path d="M13 25h31l8 7-8 7H13z" fill="#1B5FC1"/><rect x="17" y="28.5" width="7" height="7" rx="1" fill="white"/><rect x="26" y="28.5" width="7" height="7" rx="1" fill="white"/><rect x="35" y="28.5" width="6" height="7" rx="1" fill="white"/>',
      '#1B5FC1',
    ),
    width: 64,
    height: 64,
  },
  air: {
    id: 'air',
    url: svg(
      '<path d="M51 32c0-1.7-1.6-3-3.5-3H39L29 16h-4.5l5 13H21l-4-5h-3.5l2.2 8-2.2 8H17l4-5h8.5l-5 13H29l10-13h8.5c1.9 0 3.5-1.3 3.5-3z" fill="#1E293B"/>',
      '#1E293B',
    ),
    width: 64,
    height: 64,
  },
  route: {
    id: 'route',
    url: svg('<rect x="12" y="25" width="28" height="14" rx="2" fill="#647082"/><rect x="42" y="26.5" width="10" height="11" rx="2.5" fill="#647082"/>', '#647082'),
    width: 64,
    height: 64,
  },
}
const ICON_PX = { mer: 30, air: 26, route: 22 }
const PERIODE = { mer: 18000, air: 6500, route: 9000 }
/** Distribution Afrique : vitesse constante (ms par km) pour que les petits tronçons ne clignotent pas. */
const MS_KM = { mer: 3.2, air: 2, route: 6 }
const periode = (f: Flow) => (f.dernier && f.region === 'afrique' ? Math.max(2600, f.km * MS_KM[f.mode]) : PERIODE[f.mode])

/** Losange des points de transbordement. */
const LOSANGE = {
  id: 'losange',
  url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><path d="M24 4 44 24 24 44 4 24z" fill="#0F1B2D" stroke="white" stroke-width="4" stroke-linejoin="round"/><path d="M24 16 32 24 24 32 16 24z" fill="white"/></svg>',
  )}`,
  width: 48,
  height: 48,
}

// ---------------------------------------------------------------------------
// Destinations et libellés
// ---------------------------------------------------------------------------
interface Dest {
  id: string
  name: string
  at: LonLat
  tonnes: number
  chaine: string
}

const DESTS: Dest[] = [
  ...B.afrique.pays
    .filter((p) => finDe(p.nom) ?? PAYS_AF[norm(p.nom)])
    .map((p) => ({
      id: `pays:${p.nom}`,
      name: p.nom,
      at: finDe(p.nom) ?? PAYS_AF[norm(p.nom)].at,
      tonnes: p.kg_an / 1000,
      chaine: gatewayDe(p.nom) === 'JNB' ? 'jnb' : 'bzv',
    })),
  ...B.inde.villes.map((v) => ({ id: `ville:${v.nom}`, name: v.nom, at: VILLES_IN[v.nom], tonnes: v.kg_an / 1000, chaine: 'inde' })),
]

const SITE_R: Record<Site['kind'], number> = { usine: 8, gateway: 8.5, entrepot: 8.5, port: 6, aeroport: 6 }
const SITE_CHAINE: Record<string, string[]> = {
  shanghai: ['jnb', 'bzv', 'inde', 'av-afrique', 'av-inde'],
  singapour: ['londres'],
  heathrow: ['londres'],
  durban: ['jnb'],
  jnb: ['jnb'],
  'pointe-noire': ['bzv'],
  bzv: ['bzv'],
  'nhava-sheva': ['inde'],
  bom: ['inde'],
  bhiwandi: ['inde'],
}
const NOUVEAUX = ['durban', 'pointe-noire', 'nhava-sheva', 'bom', 'jnb', 'bzv', 'bhiwandi']
const SITES_AVANT = SITES.filter((s) => !NOUVEAUX.includes(s.id))
const destR = (t: number) => 2.6 + Math.sqrt(t) * 0.45

/** Escales du schéma Afrique : ports d'arrivée des feeders et points de transbordement. */
type Escale = Noeud & { key: string }
const ESCALES: Escale[] = Object.values(NOEUDS)
  .filter((n) => (n.type === 'port' || n.type === 'relais') && !SITES.some((s) => s.id === n.id))
  .map((n) => ({ ...n, key: n.id, id: `n:${n.id}` }))
const PORTS = ESCALES.filter((n) => !n.transbordement)
const TRANSB = ESCALES.filter((n) => n.transbordement)
const nomCourt = (n: string) => n.replace(/\s*\(.*\)$/, '')

const LABELS = [
  ...SITES.map((s) => ({ id: s.id, text: s.name, at: s.at, prio: 1000 + SITE_R[s.kind] * 10, site: true, r: SITE_R[s.kind] })),
  ...DESTS.filter((d) => !(d.id.startsWith('pays:') && SCHEMA_PAYS[d.id.slice(5)]?.local)).map((d) => ({
    id: d.id,
    text: d.name,
    at: d.at,
    prio: d.tonnes,
    site: false,
    r: destR(d.tonnes),
  })),
  ...ESCALES.map((n) => ({
    id: n.id,
    text: n.transbordement ? `${nomCourt(n.nom)} · ${n.type === 'relais' ? 'relais' : 'transbordement'} vers ${n.transbordement}` : nomCourt(n.nom),
    at: n.at,
    prio: n.transbordement ? 900 : 2,
    site: false,
    r: n.transbordement ? 8 : 4,
  })),
]
type Label = (typeof LABELS)[number]
type Bul = { f: Flow | null; at: LonLat; text: string }

/** Points d'alerte des chocs rejouables. */
const ALERTES: Record<RiskId, { at: LonLat; texte: string; flux: string[] } | null> = {
  R1: { at: [31.03, -29.87], texte: 'R1 · Durban congestionné', flux: ['afr-mer-durban', 'afr-route-jnb'] },
  R2: { at: [43.4, 12.6], texte: 'R2 · Bab el-Mandeb fermé : schéma non exposé', flux: [] },
  R7: null,
}

/** Tirets des tracés aériens, calculés une fois par schéma. */
const TIRETS: Record<Schema, Tiret[]> = {
  apres: GEOMS.filter((f) => f.mode === 'air').flatMap((f) => tirets(f)),
  avant: GEOMS_AVANT.filter((f) => f.mode === 'air').flatMap((f) => tirets(f)),
}

const visibleFlow = (f: Flow, v: Visible) => v[f.mode] && (!f.dernier || v.pays)
const PAR_ID = Object.fromEntries(GEOMS.map((f) => [f.id, f]))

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

const DEST_OPACITY = ['interpolate', ['linear'], ['get', 't'], 0, 0.05, 120, 0.14, 433, 0.19] as any

function style(world: GeoJSON.FeatureCollection): StyleSpecification {
  return {
    version: 8,
    sources: { world: { type: 'geojson', data: world } },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': '#E4EAF2' } },
      { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': '#FFFFFF' } },
      { id: 'dest', type: 'fill', source: 'world', filter: ['>', ['get', 't'], 0], paint: { 'fill-color': '#1B5FC1', 'fill-opacity': DEST_OPACITY } },
      { id: 'borders', type: 'line', source: 'world', paint: { 'line-color': '#D3DAE3', 'line-width': 0.6 } },
    ],
  }
}

interface Props {
  leviers: Leviers
  schema: Schema
  visible: Visible
  vue: Vue
  selected: string | null
  onSelect: (id: string | null) => void
  padRight: number
  padLeft: number
  /** Hauteur occupée en bas (légende). */
  padBottom: number
  /** Zones occupées par les panneaux (px dans le conteneur). */
  avoid: (w: number, h: number) => Rect[]
  choc: ChocCarte | null
  /** Scénario de comparaison, dessiné en gris sous les flux affichés. */
  reference: Reference | null
  /** Alerte analysée par la cellule de crise : points touchés et flux en aval. */
  crise: CriseCarte | null
  /** Cadre imposé (remplace celui de la vue), ex. la zone touchée par une crise. */
  cadre?: [[number, number], [number, number]]
}

export interface CriseCarte {
  points: { at: LonLat; texte: string }[]
  flux: string[]
}

export interface Reference {
  nom: string
  flows: Flow[]
  /** Même réseau (deux scénarios du nouveau schéma) : les écarts de tonnage sont affichés. */
  memeReseau: boolean
}

const NOM_MODE = { mer: 'Mer', air: 'Avion', route: 'Route' }

export function MapCanvas({ leviers, schema, visible, vue, selected, onSelect, padRight, padLeft, padBottom, avoid, choc, reference, crise, cadre }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const overlay = useRef<MapboxOverlay | null>(null)
  const [ready, setReady] = useState(false)
  const st = useRef({
    flows: flows(leviers, schema),
    visible,
    selected,
    onSelect,
    avoid,
    moved: true,
    hover: null as string | null,
    surface: leviers.surfaceM2,
    choc,
    schema,
    vue,
    reference,
    crise,
    cadre: cadre as Props['cadre'],
    userMoved: false,
    padding: () => ({ top: 64, bottom: 56, left: 40, right: 40 }),
  })
  Object.assign(st.current, { visible, selected, onSelect, choc, schema, vue, reference, crise, cadre, surface: leviers.surfaceM2 })
  st.current.padding = () => ({ top: cadre ? 36 : 64, bottom: padBottom + 16, left: (cadre ? 28 : 40) + padLeft, right: (cadre ? 28 : 40) + padRight })
  if (st.current.avoid !== avoid) st.current.moved = true
  st.current.avoid = avoid

  useEffect(() => {
    st.current.flows = flows(leviers, schema)
  }, [leviers, schema])

  useEffect(() => {
    let raf = 0
    let dead = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ;(async () => {
      const [world] = await Promise.all([loadWorld(), document.fonts.load('600 12px Inter'), document.fonts.load('500 12px Inter')])
      if (dead || !el.current) return
      const m = new maplibregl.Map({
        container: el.current,
        style: style(world),
        bounds: cadre ?? BOUNDS[vue],
        fitBoundsOptions: { padding: { top: 60, bottom: 40, left: 40, right: 40 } },
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        minZoom: cadre ? 0.5 : 1.6,
        maxZoom: 8,
      })
      m.touchZoomRotate.disableRotation()
      map.current = m
      const ov = new MapboxOverlay({
        interleaved: false,
        layers: [],
        getCursor: ({ isHovering, isDragging }) => (isDragging ? 'grabbing' : isHovering ? 'pointer' : 'grab'),
        onHover: (info: PickingInfo) => {
          const o = info.object as any
          const h = !o
            ? null
            : info.layer?.id.startsWith('flows')
              ? PAR_ID[o.id]?.pays
                ? `troncon:${o.id}`
                : `flow:${o.chaine}`
              : o.id
                ? `site:${o.id}`
                : null
          if (h !== st.current.hover) st.current.hover = h
        },
        onClick: (info: PickingInfo) => {
          const o = info.object as any
          if (!o) return st.current.onSelect(null)
          st.current.onSelect(info.layer?.id.startsWith('flows') ? `flux:${o.id}` : o.id)
        },
        getTooltip: ({ object, layer }: PickingInfo) => {
          if (!object || !layer) return null
          const o = object as any
          let html = ''
          if (layer.id.startsWith('flows')) {
            const f = st.current.flows.find((x) => x.id === o.id)
            if (!f) return null
            const mode = f.mode === 'mer' ? 'Navire' : f.mode === 'air' ? 'Avion' : 'Camion'
            const pays = f.pays ? `<div style="color:#3A4759;margin-top:2px">Pour : ${f.pays.join(', ')}</div>` : ''
            html = `<div style="font-weight:600">${mode} · ${int(f.tonnes)} t / an</div><div style="color:#6B7685">${label(f.from)} → ${label(f.to)} · ${int(f.km)} km${f.transit ? ' · ' + f.transit.v : ''}</div>${pays}<div style="color:#9AA3B0;margin-top:2px">Cliquer pour le détail</div>`
          } else if (layer.id === 'escales' || layer.id === 'transbordements') {
            const n = o as Escale
            const role = n.transbordement
              ? `${n.type === 'relais' ? 'Relais routier' : 'Transbordement mer → route'} · vers ${n.transbordement}`
              : `Port d’arrivée · ${Object.values(SCHEMA_PAYS)
                  .filter((p) => p.mer === n.key)
                  .map((p) => p.nom)
                  .join(', ')}`
            html = `<div style="font-weight:600">${n.nom}</div><div style="color:#6B7685">${role}</div><div style="color:#9AA3B0;margin-top:2px">Cliquer pour le détail</div>`
          } else if (layer.id === 'sites') html = `<div style="font-weight:600">${o.name}</div><div style="color:#9AA3B0">Cliquer pour le détail</div>`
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
      m.on('movestart', (e: any) => {
        if (e.originalEvent) st.current.userMoved = true
      })
      m.on('resize', () => {
        st.current.moved = true
        if (!st.current.userMoved) m.fitBounds(st.current.cadre ?? BOUNDS[st.current.vue], { padding: st.current.padding(), duration: 0 })
      })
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

  useEffect(() => {
    if (!ready || !map.current) return
    map.current.setPaintProperty('dest', 'fill-opacity', visible.pays ? DEST_OPACITY : 0)
  }, [ready, visible.pays])

  useEffect(() => {
    if (!ready || !map.current) return
    st.current.userMoved = false
    map.current.fitBounds(cadre ?? BOUNDS[vue], { padding: st.current.padding(), duration: 900, essential: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, vue, JSON.stringify(cadre)])

  useEffect(() => {
    const m = map.current
    if (!ready || !m || !selected) return
    const at = posOf(selected, st.current.flows)
    if (!at) return
    const p = m.project(at as [number, number])
    const W = m.getContainer().clientWidth
    const H = m.getContainer().clientHeight
    const hidden = p.x > W - padRight - 48 || p.x < padLeft + 40 || p.y < 72 || p.y > H - padBottom - 20
    if (hidden) m.easeTo({ center: [at[0], m.getCenter().lat], offset: [(padLeft - padRight) / 2, 0], duration: 500 })
  }, [ready, selected, padRight, padLeft])

  // Données dérivées, recalculées seulement quand elles changent (deck.gl compare les tableaux par référence).
  const cache = useRef<{ key: string; byLayer: Flow[]; sol: Flow[]; byId: Record<string, Flow>; bulles: { f: Flow; at: LonLat; text: string }[]; labels: (LabelOut & { l: Label })[] } | null>(null)

  const layers = (now: number, reduce: boolean) => {
    const S = st.current
    const { flows: F, visible: V, selected: sel, hover } = S
    const alerte = S.choc ? ALERTES[S.choc.risk] : null
    const K = S.schema === 'apres' ? S.crise : null
    // Alertes : choc rejoué (Disruption) et points touchés par l'alerte analysée.
    const pointsK = K ? K.points.map((p, i) => ({ at: p.at, texte: p.texte, flux: i === 0 ? K.flux : [] })) : []
    // Un même lieu n'a qu'une étiquette : l'alerte analysée remplace celle du choc rejoué.
    const proche = (a: LonLat, b: LonLat) => Math.abs(a[0] - b[0]) < 0.3 && Math.abs(a[1] - b[1]) < 0.3
    const alertes = [
      ...(alerte && !pointsK.some((p) => proche(p.at, alerte.at)) ? [alerte] : alerte ? [{ ...alerte, texte: '', at: alerte.at }] : []),
      ...pointsK,
    ]
    const fluxAlerte = new Set(alertes.flatMap((a) => a.flux))
    const criseKey = K ? K.points.map((p) => p.texte).join('|') + K.flux.length : ''
    const R = S.reference
    const dataKey = S.schema + F.map((f) => f.tonnes.toFixed(1)).join() + JSON.stringify(V) + (S.choc?.risk ?? '') + (R ? `${R.nom}${R.memeReseau}` : '') + criseKey
    const m = map.current
    if (m && (!cache.current || cache.current.key !== dataKey || S.moved)) {
      S.moved = false
      const W = m.getContainer().clientWidth
      const H = m.getContainer().clientHeight
      const proj = (p: LonLat): [number, number] => {
        const q = m.project(p as [number, number])
        return [q.x, q.y]
      }
      const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
      // Bulles de transit : ancrées sur le tracé, gardées seulement si elles ne recouvrent rien.
      const taken: Rect[] = [...S.avoid(W, H)]
      for (const a of alertes) {
        const [x, y] = proj(a.at)
        const w = textWidth(a.texte, 11.5) + 18
        taken.push({ x: x - w / 2, y: y - 44, w, h: 28 })
      }
      const bulles: { f: Flow; at: LonLat; text: string }[] = []
      // En comparaison sur le même réseau : les bulles montrent les écarts de tonnage au scénario gris.
      const tRef = R?.memeReseau ? Object.fromEntries(R.flows.map((f) => [f.id, f.tonnes])) : null
      const ecart = (f: Flow) => (tRef ? f.tonnes - (tRef[f.id] ?? 0) : 0)
      const cand = tRef
        ? F.filter((f) => !f.dernier && Math.abs(ecart(f)) >= 1 && visibleFlow(f, V)).sort((a, b) => Math.abs(ecart(b)) - Math.abs(ecart(a)))
        : F.filter((f) => f.bulle && f.tonnes > 0.01 && visibleFlow(f, V)).sort((a, b) => (b.bulle!.prio ?? b.tonnes) - (a.bulle!.prio ?? a.tonnes))
      for (const f of cand) {
        const at = along(f.path, f.ts, f.bulle?.f ?? 0.5).at
        const [x, y] = proj(at)
        const e = ecart(f)
        const text = tRef ? `${NOM_MODE[f.mode]} ${e > 0 ? '+' : '−'}${int(Math.abs(e))} t/an vs ${R!.nom}` : f.bulle!.texte(f.tonnes)
        const w = textWidth(text, 11.5) + 18
        const box = { x: x - w / 2, y: y - 12, w, h: 24 }
        if (box.x < 4 || box.y < 4 || box.x + box.w > W - 4 || box.y + box.h > H - 4 || taken.some((t) => hit(t, box))) continue
        taken.push(box)
        bulles.push({ f, at, text })
      }
      // Libellés des sites et des destinations.
      const labs = LABELS.filter((l) =>
        l.site ? V.sites && !(S.schema === 'avant' && NOUVEAUX.includes(l.id)) : V.pays && !(S.schema === 'avant' && l.id.startsWith('n:')),
      )
      const lc = labs.map((l) => ({ id: l.id, text: l.text, px: proj(l.at), r: l.r, size: l.site ? 12.5 : 11, prio: l.prio, force: l.site }))
      const dots = [
        ...(V.sites ? SITES.filter((s) => !(S.schema === 'avant' && NOUVEAUX.includes(s.id))).map((s) => ({ px: proj(s.at), r: SITE_R[s.kind] })) : []),
        ...(V.pays ? DESTS.map((d) => ({ px: proj(d.at), r: destR(d.tonnes), soft: true })) : []),
        ...(V.pays && S.schema === 'apres' ? ESCALES.map((n) => ({ px: proj(n.at), r: n.transbordement ? 8 : 4, soft: !n.transbordement })) : []),
      ]
      const byId = Object.fromEntries(labs.map((l) => [l.id, l]))
      const res = place(lc, dots, taken, W, H)
      cache.current = { key: dataKey, byLayer: F, sol: F.filter((f) => f.mode !== 'air'), byId: Object.fromEntries(F.map((f) => [f.id, f])), bulles, labels: res.map((o) => ({ ...o, l: byId[o.id] })) }
    }
    const C = cache.current
    if (!C) return []

    // Survol : un pays ou un tronçon Afrique met en avant tout son trajet depuis Shanghai.
    const paysSurvol: string[] | null = !hover
      ? null
      : hover.startsWith('troncon:')
        ? (PAR_ID[hover.slice(8)]?.pays ?? null)
        : hover.startsWith('site:pays:') && SCHEMA_PAYS[hover.slice(10)]
          ? [hover.slice(10)]
          : null
    const gwSurvol = paysSurvol ? new Set<string>(paysSurvol.map((n) => (gatewayDe(n) === 'JNB' ? 'jnb' : 'bzv'))) : null
    const related = (f: { chaine: string; from: string; to: string; pays?: string[]; dernier?: boolean }) => {
      if (!hover) return true
      if (paysSurvol) return f.pays ? f.pays.some((n) => paysSurvol.includes(n)) : !f.dernier && gwSurvol!.has(f.chaine)
      if (hover.startsWith('flow:')) return f.chaine === hover.slice(5)
      const id = hover.slice(5)
      return f.from === id || f.to === id || (SITE_CHAINE[id] ?? []).includes(f.chaine)
    }
    const enAlerte = (f: Flow) => fluxAlerte.has(f.id)
    const estompe = K && !hover ? 0.32 : 1
    const w = (f: Flow) => (visibleFlow(f, V) ? largeur(f.tonnes) : 0)
    const colorKey = `${hover}|${S.choc?.risk ?? ''}|${criseKey}`
    const lid = S.schema

    const zoom = m?.getZoom() ?? 2
    const vehicules: { at: LonLat; angle: number; mode: Flow['mode'] }[] = []
    if (V.vehicules && !reduce) {
      for (const f of C.byLayer) {
        if (!visibleFlow(f, V) || f.tonnes <= 0.01 || f.km < 60) continue
        if (f.dernier && S.schema === 'apres' && f.mode === 'route' && (zoom < 3.2 || f.tonnes < 15)) continue
        if (f.dernier && S.schema === 'apres' && f.mode === 'mer' && f.tonnes < 15) continue
        if (f.dernier && S.schema === 'avant' && f.tonnes < 30) continue
        if (hover && !related(f)) continue
        const n = f.retour ? 2 : f.dernier ? 1 : Math.min(3, Math.max(1, Math.ceil(f.tonnes / 90)))
        const seed = ((f.id.length * 37) % 100) / 100
        for (let k = 0; k < n; k++) {
          const ph = (now / periode(f) + k / n + seed) % 1
          const inverse = f.retour && k % 2 === 1
          const v = along(f.path, f.ts, inverse ? 1 - ph : ph)
          vehicules.push({ at: v.at, angle: inverse ? v.angle + 180 : v.angle, mode: f.mode })
        }
      }
    }
    const pulse = (now % 1600) / 1600
    const estNouveau = (s: Site) => S.schema === 'avant' && NOUVEAUX.includes(s.id)

    const ghost = R ? R.flows.filter((f) => f.tonnes > 0.01 && visibleFlow(f, V)) : []
    return [
      // Scénario de comparaison : flux en gris, sous les flux affichés.
      new PathLayer<Flow>({
        id: `ghost-${R?.nom ?? 'aucun'}-${R?.memeReseau ? 'meme' : 'autre'}`,
        data: ghost,
        getPath: (f) => f.path as any,
        getColor: [15, 27, 45, R?.memeReseau ? 46 : 34],
        getWidth: (f) => largeur(f.tonnes) + (R?.memeReseau ? 4 : 0),
        widthUnits: 'pixels',
        capRounded: true,
        jointRounded: true,
        updateTriggers: { getWidth: dataKey },
      }),
      // Liseré blanc (style routier) sous la mer et la route.
      new PathLayer<Flow>({
        id: `casing-${lid}`,
        data: C.byLayer,
        getPath: (f) => f.path as any,
        getColor: (f) => (f.mode === 'air' ? [0, 0, 0, 0] : alpha(WHITE, related(f) ? 0.95 : 0.4)),
        getWidth: (f) => (w(f) > 0 && f.mode !== 'air' ? w(f) + 3.5 : 0),
        widthUnits: 'pixels',
        capRounded: true,
        jointRounded: true,
        updateTriggers: { getWidth: dataKey, getColor: colorKey },
        transitions: { getWidth: 220 },
      }),
      new PathLayer<Flow>({
        id: `flows-sol-${lid}`,
        data: C.sol,
        getPath: (f) => f.path as any,
        getColor: (f) => (enAlerte(f) ? ALERT : alpha(COLOR[f.mode], related(f) ? 0.88 * estompe : 0.12)),
        getWidth: w,
        widthUnits: 'pixels',
        capRounded: true,
        jointRounded: true,
        pickable: true,
        updateTriggers: { getWidth: dataKey, getColor: colorKey },
        transitions: { getWidth: 220 },
      }),
      new PathLayer<Tiret>({
        id: `flows-air-${lid}`,
        data: TIRETS[S.schema],
        getPath: (t) => t.path as any,
        getColor: (t) =>
          C.byId[t.id] && enAlerte(C.byId[t.id]) ? alpha(ALERT, 0.85) : alpha(AIR, related(C.byId[t.id] ?? { chaine: t.chaine, from: '', to: '' }) ? 0.62 * estompe : 0.1),
        getWidth: (t) => (C.byId[t.id] ? w(C.byId[t.id]) : 0),
        widthUnits: 'pixels',
        capRounded: true,
        jointRounded: true,
        pickable: true,
        updateTriggers: { getWidth: dataKey, getColor: colorKey },
        transitions: { getWidth: 220 },
      }),
      new ScatterplotLayer<Dest>({
        id: 'dests',
        data: DESTS,
        visible: V.pays,
        getPosition: (d) => d.at,
        getRadius: (d) => destR(d.tonnes),
        radiusUnits: 'pixels',
        getFillColor: (d) =>
          alpha(MER, !hover || hover === `site:${d.id}` || (paysSurvol ? paysSurvol.includes(d.name) : related({ chaine: d.chaine, from: '', to: d.id })) ? 0.9 : 0.25),
        getLineColor: WHITE,
        lineWidthUnits: 'pixels',
        getLineWidth: 1.5,
        stroked: true,
        pickable: true,
        updateTriggers: { getFillColor: colorKey },
      }),
      new ScatterplotLayer<Site>({
        id: 'sites',
        data: S.schema === 'avant' ? SITES_AVANT : SITES,
        visible: V.sites,
        getPosition: (s) => s.at,
        getRadius: (s) => (s.id === 'bhiwandi' && S.schema === 'apres' ? SITE_R.entrepot * Math.sqrt(S.surface / B.inde.surface.louee_m2) : SITE_R[s.kind]),
        radiusUnits: 'pixels',
        getFillColor: (s) => (estNouveau(s) ? alpha(WHITE, 0.4) : s.kind === 'usine' ? INK : s.kind === 'entrepot' ? MER : WHITE),
        getLineColor: (s) => (estNouveau(s) ? alpha(INK, 0.2) : s.kind === 'gateway' ? MER : s.kind === 'usine' || s.kind === 'entrepot' ? WHITE : INK),
        getLineWidth: (s) => (s.kind === 'gateway' ? 3 : 2),
        lineWidthUnits: 'pixels',
        stroked: true,
        pickable: true,
        updateTriggers: { getRadius: S.surface + S.schema, getFillColor: S.schema, getLineColor: S.schema },
        transitions: { getRadius: 220 },
      }),
      new ScatterplotLayer<Escale>({
        id: 'escales',
        data: PORTS,
        visible: V.pays && S.schema === 'apres',
        getPosition: (n) => n.at,
        getRadius: 4,
        radiusUnits: 'pixels',
        getFillColor: WHITE,
        getLineColor: (n) => alpha(INK, !paysSurvol || Object.values(SCHEMA_PAYS).some((p) => p.mer === n.key && paysSurvol.includes(p.nom)) ? 0.85 : 0.2),
        getLineWidth: 1.8,
        lineWidthUnits: 'pixels',
        stroked: true,
        pickable: true,
        updateTriggers: { getLineColor: colorKey },
      }),
      new IconLayer<Escale>({
        id: 'transbordements',
        data: TRANSB,
        visible: V.pays && S.schema === 'apres',
        getPosition: (n) => n.at,
        getIcon: () => LOSANGE,
        getSize: 17,
        sizeUnits: 'pixels',
        pickable: true,
      }),
      new IconLayer<(typeof vehicules)[number]>({
        id: 'vehicules',
        data: vehicules,
        getPosition: (v) => v.at,
        getIcon: (v) => ICONS[v.mode],
        getSize: (v) => ICON_PX[v.mode],
        getAngle: (v) => v.angle,
        sizeUnits: 'pixels',
        billboard: true,
      }),
      new ScatterplotLayer<{ at: LonLat }>({
        id: 'alerte',
        data: alertes.map((a) => ({ at: a.at })),
        getPosition: (d) => d.at,
        getRadius: 10 + pulse * 22,
        radiusUnits: 'pixels',
        getFillColor: alpha(ALERT, 0.25 * (1 - pulse)),
        stroked: true,
        getLineColor: alpha(ALERT, 0.9 * (1 - pulse)),
        getLineWidth: 2,
        lineWidthUnits: 'pixels',
        updateTriggers: { getRadius: pulse, getFillColor: pulse, getLineColor: pulse },
      }),
      new ScatterplotLayer<{ at: LonLat }>({
        id: 'selection',
        data: sel ? ([{ at: posOf(sel, F) }].filter((d) => d.at) as { at: LonLat }[]) : [],
        getPosition: (d) => d.at,
        getRadius: 15,
        radiusUnits: 'pixels',
        filled: false,
        stroked: true,
        getLineColor: MER,
        getLineWidth: 2.5,
        lineWidthUnits: 'pixels',
        updateTriggers: { getPosition: sel },
      }),
      new TextLayer<{ f: Flow | null; at: LonLat; text: string }>({
        id: 'bulles',
        data: [...C.bulles, ...alertes.filter((a) => a.texte).map((a) => ({ f: null, at: a.at, text: a.texte }))],
        getPosition: (b: Bul) => b.at,
        getText: (b: Bul) => b.text,
        getSize: 11.5,
        getColor: (b: Bul) => (!b.f ? ALERT : COLOR[b.f.mode]),
        getPixelOffset: (b: Bul) => (b.f ? [0, 0] : [0, -30]),
        fontFamily: 'Inter, system-ui, sans-serif',
        fontWeight: 600,
        characterSet: 'auto',
        background: true,
        getBackgroundColor: WHITE,
        getBorderColor: (b: Bul) => (!b.f ? ALERT : alpha(COLOR[b.f.mode], 0.55)),
        getBorderWidth: 1.5,
        backgroundPadding: [8, 5, 8, 5],
        updateTriggers: { getText: C.key, getColor: C.key, getBorderColor: C.key },
      } as any),
      new TextLayer<LabelOut & { l: Label }>({
        id: 'labels',
        data: C.labels,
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
      }),
    ]
  }

  return (
    <div className="absolute inset-0">
      <div ref={el} className="h-full w-full" />
      {!ready && <div className="absolute inset-0 grid place-items-center bg-[#E4EAF2] text-[13px] text-muted">Chargement du fond de carte…</div>}
    </div>
  )
}

function label(id: string) {
  if (id.startsWith('n:')) return nomCourt(NOEUDS[id.slice(2)]?.nom ?? id)
  if (id.startsWith('pays:')) return id.slice(5)
  if (id.startsWith('ville:')) return id.slice(6)
  return SITES.find((s) => s.id === id)?.name ?? id
}

function posOf(id: string, F: Flow[]): LonLat | undefined {
  if (id.startsWith('flux:')) {
    const f = F.find((x) => x.id === id.slice(5))
    return f ? along(f.path, f.ts, 0.5).at : undefined
  }
  const s = SITES.find((x) => x.id === id)
  if (s) return s.at
  if (id.startsWith('n:')) return NOEUDS[id.slice(2)]?.at
  return DESTS.find((d) => d.id === id)?.at
}
