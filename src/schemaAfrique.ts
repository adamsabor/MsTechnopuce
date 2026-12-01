/**
 * Schéma des flux Afrique révisé par l'équipe (reference/schema_flux_afrique.json).
 *
 * Décrit les liaisons seulement : modes, ports de transbordement, destinations finales.
 * Tonnages par pays : sujet. Les coûts des gateways sont ceux du dossier du 30/11, calculés sur le
 * rattachement V9 avec l'Égypte à Johannesburg (voir `CHANGEMENTS`). L'Égypte est la seule liaison
 * aérienne depuis un gateway (Johannesburg → Le Caire).
 */
import { B } from './engine'
import data from '../reference/schema_flux_afrique.json'
import { SITE, VILLES_IN, type LonLat } from './geo'

export type Gw = 'JNB' | 'BZV'
export type TypeNoeud = 'port' | 'gateway' | 'relais' | 'ville'

export interface Noeud {
  id: string
  nom: string
  type: TypeNoeud
  at: LonLat
  /** Pays dont la marchandise change de mode ici (port → route vers un pays enclavé, relais). */
  transbordement?: string
}

export interface PaysSchema {
  nom: string
  gateway: Gw
  /** Port d'arrivée du feeder maritime depuis Pointe-Noire. */
  mer?: string
  /** Chaîne routière (identifiants de nœuds). */
  route: string[]
  /** Liaison aérienne depuis la gateway (identifiants de nœuds), ex. Johannesburg → Le Caire. */
  air: string[]
  /** Livraison sur place (pays de la gateway). */
  local?: string
  /** Nœud de livraison finale. */
  fin: string
  /** Escales maritimes depuis Pointe-Noire jusqu'au port d'arrivée. */
  escales: string[]
}

const D = data as unknown as {
  source: string
  noeuds: Record<string, { nom: string; type: TypeNoeud; at: [number, number]; transbordement?: string }>
  couloirs_mer: Record<string, string[]>
  pays: Record<string, { gateway: Gw; mer?: string; route?: string[]; air?: string[]; local?: string }>
}

export const SOURCE_SCHEMA = D.source

export const NOEUDS: Record<string, Noeud> = Object.fromEntries(
  Object.entries(D.noeuds).map(([id, n]) => [id, { id, nom: n.nom, type: n.type, at: n.at as LonLat, transbordement: n.transbordement }]),
)

export const COULOIRS = D.couloirs_mer

function escalesVers(port: string): string[] {
  for (const c of Object.values(COULOIRS)) {
    const i = c.indexOf(port)
    if (i > 0) return c.slice(0, i + 1)
  }
  return []
}

export const SCHEMA_PAYS: Record<string, PaysSchema> = Object.fromEntries(
  Object.entries(D.pays).map(([nom, p]) => {
    const route = p.route ?? []
    const air = p.air ?? []
    const fin = p.local ?? air[air.length - 1] ?? route[route.length - 1] ?? p.mer!
    return [nom, { nom, gateway: p.gateway, mer: p.mer, route, air, local: p.local, fin, escales: p.mer ? escalesVers(p.mer) : [] }]
  }),
)

/** Gateway d'un pays dans le schéma révisé (repli : rattachement du dossier). */
export const gatewayDe = (nom: string): Gw => SCHEMA_PAYS[nom]?.gateway ?? (B.afrique.pays.find((p) => p.nom === nom)?.gateway as Gw)

/** Pays dont le rattachement du schéma révisé diffère de celui du chiffrage (V9 + Égypte à Johannesburg). */
export const CHANGEMENTS = B.afrique.pays
  .filter((p) => SCHEMA_PAYS[p.nom] && SCHEMA_PAYS[p.nom].gateway !== p.gateway)
  .map((p) => ({ nom: p.nom, avant: p.gateway as Gw, apres: SCHEMA_PAYS[p.nom].gateway }))

/** Point de livraison finale d'un pays. */
export const finDe = (nom: string): LonLat | undefined => {
  const s = SCHEMA_PAYS[nom]
  return s ? NOEUDS[s.fin]?.at : undefined
}

/** Itinéraire lisible : « Pointe-Noire → mer → Abidjan → route → Bamako ». */
export function itineraire(nom: string): string {
  const s = SCHEMA_PAYS[nom]
  if (!s) return ''
  if (s.local) return `Distribution locale depuis ${NOEUDS[s.local].nom}`
  if (s.air.length) return `${s.gateway === 'JNB' ? 'Durban → route → ' : ''}${s.air.map((x) => NOEUDS[x].nom).join(' → avion → ')}`
  const parts: string[] = []
  if (s.mer) parts.push(`Pointe-Noire → mer → ${NOEUDS[s.mer].nom}`)
  const r = s.mer ? s.route.slice(1) : s.route
  if (r.length) {
    if (!s.mer) parts.push(NOEUDS[s.route[0]].nom)
    parts.push(`route → ${r.map((x) => NOEUDS[x].nom).join(' → ')}`)
  }
  return parts.join(' → ')
}

/** Coordonnées d'un point du réseau (site, nœud du schéma, pays ou ville), désigné par la cellule de crise. */
export function positionPoint(id: string): LonLat | undefined {
  if (SITE[id]) return SITE[id].at
  if (id.startsWith('n:')) return NOEUDS[id.slice(2)]?.at
  if (id.startsWith('pays:')) return finDe(id.slice(5))
  if (id.startsWith('ville:')) return VILLES_IN[id.slice(6)]
  return undefined
}
