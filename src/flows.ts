/**
 * Flux de la carte : géométrie fixe, tonnages recalculés depuis les leviers (fonctions pures).
 */
import { B, type Leviers } from './engine'
import { arc, norm, PAYS_AF, ROUTES_MER, SITE, smooth, stamps, VILLES_IN, type LonLat } from './geo'

export type Mode = 'mer' | 'air' | 'route'
/** Couche d'affichage : chaîne principale (mer/air) ou distribution vers les destinations (pays). */
export type Couche = 'mer' | 'air' | 'pays'

export interface FlowGeom {
  id: string
  mode: Mode
  couche: Couche
  from: string
  to: string
  region: 'afrique' | 'inde' | 'londres'
  path: LonLat[]
  ts: number[]
}

export interface Flow extends FlowGeom {
  tonnes: number
}

const at = (id: string) => SITE[id].at

function geom(g: Omit<FlowGeom, 'ts'>): FlowGeom {
  return { ...g, ts: stamps(g.path) }
}

const tonnesGateway = (gw: string) =>
  B.afrique.pays.filter((p) => p.gateway === gw).reduce((s, p) => s + p.kg_an, 0) / 1000

export const T_JNB = tonnesGateway('JNB')
export const T_BZV = tonnesGateway('BZV')
export const T_INDE = B.inde.villes.reduce((s, v) => s + v.kg_an, 0) / 1000

/** Géométrie de tous les flux, calculée une seule fois. L'ordre est stable (transitions d'épaisseur). */
export const GEOMS: FlowGeom[] = (() => {
  const g: FlowGeom[] = []
  // --- Afrique : chaîne principale
  g.push(geom({ id: 'afr-mer-durban', mode: 'mer', couche: 'mer', region: 'afrique', from: 'shanghai', to: 'durban', path: smooth(ROUTES_MER.durban) }))
  g.push(geom({ id: 'afr-route-jnb', mode: 'route', couche: 'mer', region: 'afrique', from: 'durban', to: 'jnb', path: arc(at('durban'), at('jnb'), 0.08, 16) }))
  g.push(geom({ id: 'afr-mer-pn', mode: 'mer', couche: 'mer', region: 'afrique', from: 'shanghai', to: 'pointe-noire', path: smooth(ROUTES_MER['pointe-noire']) }))
  g.push(geom({ id: 'afr-route-bzv', mode: 'route', couche: 'mer', region: 'afrique', from: 'pointe-noire', to: 'bzv', path: arc(at('pointe-noire'), at('bzv'), 0.08, 16) }))
  g.push(geom({ id: 'afr-air-jnb', mode: 'air', couche: 'air', region: 'afrique', from: 'shanghai', to: 'jnb', path: arc(at('shanghai'), at('jnb'), 0.1) }))
  g.push(geom({ id: 'afr-air-bzv', mode: 'air', couche: 'air', region: 'afrique', from: 'shanghai', to: 'bzv', path: arc(at('shanghai'), at('bzv'), 0.07) }))
  // --- Afrique : dernier tronçon depuis les gateways
  for (const p of B.afrique.pays) {
    const d = PAYS_AF[norm(p.nom)]
    if (!d || d.mode === 'local') continue
    const hub = p.gateway === 'JNB' ? 'jnb' : 'bzv'
    const mode: Mode = d.mode === 'air' ? 'air' : 'route'
    g.push(geom({ id: `afr-dt-${p.nom}`, mode, couche: 'pays', region: 'afrique', from: hub, to: `pays:${p.nom}`, path: arc(at(hub), d.at, 0.14, 32) }))
  }
  // --- Inde
  g.push(geom({ id: 'ind-mer', mode: 'mer', couche: 'mer', region: 'inde', from: 'shanghai', to: 'nhava-sheva', path: smooth(ROUTES_MER['nhava-sheva']) }))
  g.push(geom({ id: 'ind-route-ns', mode: 'route', couche: 'mer', region: 'inde', from: 'nhava-sheva', to: 'bhiwandi', path: [at('nhava-sheva'), at('bhiwandi')] }))
  g.push(geom({ id: 'ind-air', mode: 'air', couche: 'air', region: 'inde', from: 'shanghai', to: 'bom', path: arc(at('shanghai'), at('bom'), 0.1) }))
  g.push(geom({ id: 'ind-route-bom', mode: 'route', couche: 'air', region: 'inde', from: 'bom', to: 'bhiwandi', path: [at('bom'), at('bhiwandi')] }))
  for (const v of B.inde.villes) {
    if (v.nom === 'Bhiwandi') continue
    g.push(geom({ id: `ind-dt-${v.nom}`, mode: 'route', couche: 'pays', region: 'inde', from: 'bhiwandi', to: `ville:${v.nom}`, path: arc(at('bhiwandi'), VILLES_IN[v.nom], 0.1, 24) }))
  }
  // --- Londres
  g.push(geom({ id: 'lon-air', mode: 'air', couche: 'air', region: 'londres', from: 'singapour', to: 'heathrow', path: arc(at('singapour'), at('heathrow'), 0.12) }))
  return g
})()

/** Tonnage annuel de chaque flux selon les leviers. */
export function flows(l: Leviers): Flow[] {
  const merAf = l.merAfrique
  const merIn = l.merInde
  const t: Record<string, number> = {
    'afr-mer-durban': merAf * T_JNB,
    'afr-route-jnb': merAf * T_JNB,
    'afr-mer-pn': merAf * T_BZV,
    'afr-route-bzv': merAf * T_BZV,
    'afr-air-jnb': (1 - merAf) * T_JNB,
    'afr-air-bzv': (1 - merAf) * T_BZV,
    'ind-mer': merIn * T_INDE,
    'ind-route-ns': merIn * T_INDE,
    'ind-air': (1 - merIn) * T_INDE,
    'ind-route-bom': (1 - merIn) * T_INDE,
    'lon-air': B.londres.tonnes,
  }
  for (const p of B.afrique.pays) t[`afr-dt-${p.nom}`] = p.kg_an / 1000
  for (const v of B.inde.villes) t[`ind-dt-${v.nom}`] = v.kg_an / 1000
  return GEOMS.map((g) => ({ ...g, tonnes: t[g.id] ?? 0 }))
}

/** Épaisseur en pixels : proportionnelle au tonnage. */
export const largeur = (tonnes: number) => (tonnes <= 0.01 ? 0 : Math.min(14, 0.9 + tonnes * 0.032))
