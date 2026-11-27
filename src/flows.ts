/**
 * Flux de la carte : géométrie fixe (tracés réels précalculés), tonnages recalculés depuis les leviers.
 *
 * - Mer : réseau maritime réel (`searoute`), précalculé dans src/data/routes.json.
 * - Route : plus court chemin sur les routes Natural Earth, précalculé.
 * - Avion : arc de grand cercle.
 */
import { B, M7, type Leviers, type Origin } from './engine'
import routes from './data/routes.json'
import { arc, geodesic, km, norm, PAYS_AF, SITE, stamps, VILLES_IN, type LonLat } from './geo'
import { int, num } from './format'

export type Mode = 'mer' | 'air' | 'route'
export type Schema = 'avant' | 'apres'

export interface Bulle {
  /** Position le long du tracé (0 → 1). */
  f: number
  /** Priorité d'affichage (par défaut : le tonnage). */
  prio?: number
  texte: (tonnes: number) => string
  o: Origin
}

export interface FlowGeom {
  id: string
  mode: Mode
  /** Distribution vers une destination finale (pays, ville) : couche « Pays ». */
  dernier: boolean
  from: string
  to: string
  region: 'afrique' | 'inde' | 'londres'
  /** Chaîne logistique : sert à mettre en avant tout le trajet au survol. */
  chaine: string
  path: LonLat[]
  ts: number[]
  km: number
  /** Délai de transit affiché, avec son origine. */
  transit?: { v: string; o: Origin }
  bulle?: Bulle
}

export interface Flow extends FlowGeom {
  tonnes: number
}

const at = (id: string) => SITE[id].at
const R = routes as unknown as { mer: Record<string, LonLat[]>; route: Record<string, LonLat[]>; km: Record<string, number> }

function g(x: Omit<FlowGeom, 'ts' | 'km'> & { km?: number }): FlowGeom {
  const len = x.km ?? x.path.slice(1).reduce((s, p, i) => s + km(x.path[i], p), 0)
  return { ...x, km: Math.round(len), ts: stamps(x.path) }
}

const road = (key: string, a: LonLat, b: LonLat) => R.route[key] ?? arc(a, b, 0.06, 16)
const sea = (port: string) => [at('shanghai'), ...R.mer[port]] as LonLat[]

const tonnesGateway = (gw: string) => B.afrique.pays.filter((p) => p.gateway === gw).reduce((s, p) => s + p.kg_an, 0) / 1000
export const T_JNB = tonnesGateway('JNB')
export const T_BZV = tonnesGateway('BZV')
export const T_INDE = B.inde.villes.reduce((s, v) => s + v.kg_an, 0) / 1000

const tAn = (t: number) => `${int(t)} t/an`
const transitMer = (s: string) => s.match(/(\d+–\d+ j)/)?.[1] ?? s

// ---------------------------------------------------------------------------
// Nouveau schéma
// ---------------------------------------------------------------------------

export const GEOMS: FlowGeom[] = (() => {
  const out: FlowGeom[] = []
  const hp = M7.afrique.hub_params
  // Afrique australe : mer Durban → route Johannesburg ; avion Shanghai → Johannesburg
  out.push(
    g({
      id: 'afr-mer-durban', mode: 'mer', dernier: false, region: 'afrique', chaine: 'jnb', from: 'shanghai', to: 'durban',
      path: sea('durban'), km: R.km['mer:durban'],
      transit: { v: transitMer(B.afrique.gateways.JNB.entree_mer), o: 'D' },
      bulle: { f: 0.56, texte: (t) => `Mer · ${tAn(t)} · ${transitMer(B.afrique.gateways.JNB.entree_mer)}`, o: 'D' },
    }),
    g({ id: 'afr-route-jnb', mode: 'route', dernier: false, region: 'afrique', chaine: 'jnb', from: 'durban', to: 'jnb', path: road('durban>jnb', at('durban'), at('jnb')), km: R.km['durban>jnb'] }),
    g({
      id: 'afr-air-jnb', mode: 'air', dernier: false, region: 'afrique', chaine: 'jnb', from: 'shanghai', to: 'jnb', path: geodesic(at('shanghai'), at('jnb')),
      transit: { v: `${hp.JNB.d_air} j`, o: 'H' },
      bulle: { f: 0.42, texte: (t) => `Avion · ${tAn(t)} · ${hp.JNB.d_air} j`, o: 'H' },
    }),
  )
  // Afrique centrale, de l'Ouest et du Nord : mer Pointe-Noire → route Brazzaville ; avion → Brazzaville
  out.push(
    g({
      id: 'afr-mer-pn', mode: 'mer', dernier: false, region: 'afrique', chaine: 'bzv', from: 'shanghai', to: 'pointe-noire',
      path: sea('pointe-noire'), km: R.km['mer:pointe-noire'],
      transit: { v: transitMer(B.afrique.gateways.BZV.entree_mer), o: 'D' },
      bulle: { f: 0.84, texte: (t) => `Mer · ${tAn(t)} · ${transitMer(B.afrique.gateways.BZV.entree_mer)}`, o: 'D' },
    }),
    g({ id: 'afr-route-bzv', mode: 'route', dernier: false, region: 'afrique', chaine: 'bzv', from: 'pointe-noire', to: 'bzv', path: road('pointe-noire>bzv', at('pointe-noire'), at('bzv')), km: R.km['pointe-noire>bzv'] }),
    g({
      id: 'afr-air-bzv', mode: 'air', dernier: false, region: 'afrique', chaine: 'bzv', from: 'shanghai', to: 'bzv', path: geodesic(at('shanghai'), at('bzv')),
      transit: { v: `${hp.BZV.d_air} j`, o: 'H' },
      bulle: { f: 0.62, texte: (t) => `Avion · ${tAn(t)} · ${hp.BZV.d_air} j`, o: 'H' },
    }),
  )
  // Dernier tronçon Afrique (mode du modèle V7)
  for (const p of B.afrique.pays) {
    const d = PAYS_AF[norm(p.nom)]
    if (!d || d.mode === 'local') continue
    const hub = p.gateway === 'JNB' ? 'jnb' : 'bzv'
    const mode: Mode = d.mode === 'air' ? 'air' : 'route'
    const path = mode === 'air' ? geodesic(at(hub), d.at, 40) : road(`${hub}>pays:${p.nom}`, at(hub), d.at)
    out.push(g({ id: `afr-dt-${p.nom}`, mode, dernier: true, region: 'afrique', chaine: hub, from: hub, to: `pays:${p.nom}`, path, km: R.km[`${hub}>pays:${p.nom}`] }))
  }
  // Inde : mer Nhava Sheva → Bhiwandi ; avion Mumbai → Bhiwandi ; route vers les 19 villes
  const r3 = B.risques.find((r) => r.id === 'R3')!.titre.match(/(\d+–\d+ j) Inde/)?.[1] ?? 'n.c.'
  out.push(
    g({
      id: 'ind-mer', mode: 'mer', dernier: false, region: 'inde', chaine: 'inde', from: 'shanghai', to: 'nhava-sheva', path: sea('nhava-sheva'), km: R.km['mer:nhava-sheva'],
      transit: { v: r3, o: 'D' },
      bulle: { f: 0.47, texte: (t) => `Mer · ${tAn(t)} · ${r3}`, o: 'D' },
    }),
    g({ id: 'ind-route-ns', mode: 'route', dernier: false, region: 'inde', chaine: 'inde', from: 'nhava-sheva', to: 'bhiwandi', path: road('nhava-sheva>bhiwandi', at('nhava-sheva'), at('bhiwandi')), km: R.km['nhava-sheva>bhiwandi'] }),
    g({
      id: 'ind-air', mode: 'air', dernier: false, region: 'inde', chaine: 'inde', from: 'shanghai', to: 'bom', path: geodesic(at('shanghai'), at('bom')),
      bulle: { f: 0.33, texte: (t) => `Avion · ${num(t / 52, 1)} t/semaine`, o: 'D' },
    }),
    g({ id: 'ind-route-bom', mode: 'route', dernier: false, region: 'inde', chaine: 'inde', from: 'bom', to: 'bhiwandi', path: road('bom>bhiwandi', at('bom'), at('bhiwandi')), km: R.km['bom>bhiwandi'] }),
  )
  for (const v of B.inde.villes) {
    if (v.nom === 'Bhiwandi') continue
    out.push(
      g({
        id: `ind-dt-${v.nom}`, mode: 'route', dernier: true, region: 'inde', chaine: 'inde', from: 'bhiwandi', to: `ville:${v.nom}`,
        path: road(`bhiwandi>ville:${v.nom}`, at('bhiwandi'), VILLES_IN[v.nom]), km: R.km[`bhiwandi>ville:${v.nom}`],
        transit: { v: `${v.delai_jours_ouvres} j ouvrés`, o: 'D' },
      }),
    )
  }
  // Londres
  out.push(
    g({
      id: 'lon-air', mode: 'air', dernier: false, region: 'londres', chaine: 'londres', from: 'singapour', to: 'heathrow', path: geodesic(at('singapour'), at('heathrow')),
      transit: { v: `≤ ${B.londres.delai_max_jours} j`, o: 'S' },
      bulle: { f: 0.36, texte: () => `Avion · ${B.londres.vols_par_semaine} vols/sem · ≤ ${B.londres.delai_max_jours} j`, o: 'S' },
    }),
  )
  return out
})()

// ---------------------------------------------------------------------------
// Aujourd'hui : envois directs par avion depuis Shanghai, convoi sécurisé vers Londres
// ---------------------------------------------------------------------------

export const GEOMS_AVANT: FlowGeom[] = (() => {
  const out: FlowGeom[] = []
  for (const p of B.afrique.pays) {
    const d = PAYS_AF[norm(p.nom)]
    if (!d) continue
    out.push(g({ id: `av-afr-${p.nom}`, mode: 'air', dernier: true, region: 'afrique', chaine: 'av-afrique', from: 'shanghai', to: `pays:${p.nom}`, path: geodesic(at('shanghai'), d.at, 64) }))
  }
  for (const v of B.inde.villes) {
    out.push(g({ id: `av-ind-${v.nom}`, mode: 'air', dernier: true, region: 'inde', chaine: 'av-inde', from: 'shanghai', to: `ville:${v.nom}`, path: geodesic(at('shanghai'), VILLES_IN[v.nom], 48) }))
  }
  out.push(
    g({
      id: 'av-lon', mode: 'air', dernier: false, region: 'londres', chaine: 'londres', from: 'singapour', to: 'heathrow', path: geodesic(at('singapour'), at('heathrow')),
      bulle: { f: 0.36, texte: () => 'Avion + convoi blindé BRINKS', o: 'S' },
    }),
  )
  // Bulles de synthèse portées par un tracé représentatif
  const ghana = out.find((f) => f.id === 'av-afr-Ghana')!
  ghana.bulle = { f: 0.62, prio: 1000, texte: () => `${int(B.afrique.totaux.envois_an_actuel)} envois directs / an · ${int(B.afrique.totaux.kg_par_envoi_actuel)} kg en moyenne`, o: 'S' }
  const delhi = out.find((f) => f.id === 'av-ind-New Delhi')!
  delhi.bulle = { f: 0.3, prio: 900, texte: () => `${B.inde.villes.length} villes livrées en direct, sans relais`, o: 'S' }
  return out
})()

/** Tonnage annuel de chaque flux selon le schéma et les leviers. */
export function flows(l: Leviers, schema: Schema = 'apres'): Flow[] {
  if (schema === 'avant') {
    const t: Record<string, number> = { 'av-lon': B.londres.tonnes }
    for (const p of B.afrique.pays) t[`av-afr-${p.nom}`] = p.kg_an / 1000
    for (const v of B.inde.villes) t[`av-ind-${v.nom}`] = v.kg_an / 1000
    return GEOMS_AVANT.map((x) => ({ ...x, tonnes: t[x.id] ?? 0 }))
  }
  const a = l.merAfrique
  const i = l.merInde
  const t: Record<string, number> = {
    'afr-mer-durban': a * T_JNB,
    'afr-route-jnb': a * T_JNB,
    'afr-mer-pn': a * T_BZV,
    'afr-route-bzv': a * T_BZV,
    'afr-air-jnb': (1 - a) * T_JNB,
    'afr-air-bzv': (1 - a) * T_BZV,
    'ind-mer': i * T_INDE,
    'ind-route-ns': i * T_INDE,
    'ind-air': (1 - i) * T_INDE,
    'ind-route-bom': (1 - i) * T_INDE,
    'lon-air': B.londres.tonnes,
  }
  for (const p of B.afrique.pays) t[`afr-dt-${p.nom}`] = p.kg_an / 1000
  for (const v of B.inde.villes) t[`ind-dt-${v.nom}`] = v.kg_an / 1000
  return GEOMS.map((x) => ({ ...x, tonnes: t[x.id] ?? 0 }))
}

/** Épaisseur en pixels : proportionnelle au tonnage. */
export const largeur = (tonnes: number) => (tonnes <= 0.01 ? 0 : Math.min(14, 1.2 + tonnes * 0.032))

/** Tiret d'un tracé aérien : morceau de géométrie rattaché à son flux. */
export interface Tiret {
  id: string
  chaine: string
  path: LonLat[]
}

/** Découpe un tracé en tirets géométriques (période en km), fiables quelle que soit l'épaisseur du trait. */
export function tirets(f: FlowGeom, periode = 520, plein = 0.62): Tiret[] {
  const out: Tiret[] = []
  let cur: LonLat[] = []
  let d = 0
  const on = (x: number) => x % periode < periode * plein
  for (let i = 0; i < f.path.length - 1; i++) {
    const a = f.path[i]
    const b = f.path[i + 1]
    const L = km(a, b)
    const n = Math.max(1, Math.ceil(L / 40))
    for (let k = 0; k < n; k++) {
      const p: LonLat = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]
      if (on(d)) cur.push(p)
      else if (cur.length) {
        cur.push(p)
        if (cur.length > 1) out.push({ id: f.id, chaine: f.chaine, path: cur })
        cur = []
      }
      d += L / n
    }
  }
  cur.push(f.path[f.path.length - 1])
  if (cur.length > 1 && on(d - 1)) out.push({ id: f.id, chaine: f.chaine, path: cur })
  return out
}
