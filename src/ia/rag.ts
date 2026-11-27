/**
 * Recherche dans le corpus (RAG), dans le navigateur et hors ligne : BM25 sur les passages, avec
 * synonymes métier (grève → congestion, Houthis → mer Rouge…) et bonus pour les noms propres du réseau.
 */
import type { Passage } from './corpus'

const VIDES = new Set(
  'a au aux avec ce ces dans de des du elle en et est il ils la le les leur lui mais par pas plus pour qu que qui sa se ses son sont sur un une vers ou où on ne nos notre vos votre nous vous cette cet être été fait faire tout tous toute toutes sans sous entre depuis après avant aussi comme dont si the of and to in is for on at by from'.split(' '),
)

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Racine grossière : pluriels et quelques suffixes fréquents. */
const racine = (m: string) => (m.length > 4 ? m.replace(/(ements|ement|ations|ation|ees|ee|es|s|x)$/, '') : m)

export const mots = (s: string) =>
  sansAccents(s)
    .split(/[^a-z0-9]+/)
    .filter((m) => m.length > 1 && !VIDES.has(m))
    .map(racine)

/** Synonymes métier : un terme de l'alerte ajoute ces termes à la requête. */
const SYNONYMES: Record<string, string> = {
  greve: 'congestion retard port terminal',
  syndicat: 'congestion retard port',
  transnet: 'durban port terminal congestion',
  embouteillage: 'congestion retard',
  attente: 'retard congestion',
  houthi: 'mer rouge bab mandeb suez',
  yemen: 'mer rouge bab mandeb',
  suez: 'mer rouge bab mandeb cap',
  detroit: 'malacca ormuz bab mandeb',
  piraterie: 'mer rouge bab mandeb',
  cyclone: 'port retard mer',
  tempete: 'port retard mer',
  inondation: 'route retard',
  roupie: 'change inr inde',
  inr: 'change roupie inde',
  devise: 'change',
  euro: 'change',
  inflation: 'tarif derive',
  surcharge: 'tarif fret derive',
  baf: 'tarif fret carburant',
  carburant: 'tarif fret',
  petrole: 'tarif fret carburant',
  armateur: 'mer fret conteneur',
  conteneur: 'mer fret',
  navire: 'mer fret',
  vol: 'avion perte',
  avion: 'air',
  aerien: 'air avion',
  cargo: 'avion fret',
  douane: 'douane entrepot sous douane',
  sanction: 'douane export',
  embargo: 'douane restriction',
  cyberattaque: 'wms 3pl',
  panne: 'wms 3pl',
  prestataire: '3pl wms',
  entrepot: 'bhiwandi 3pl',
  visa: 'londres emballage scelle',
  mastercard: 'londres emballage scelle',
}

export interface Trouve {
  p: Passage
  score: number
}

interface Index {
  docs: { p: Passage; tf: Map<string, number>; len: number; propres: Set<string> }[]
  df: Map<string, number>
  moy: number
}

let idx: { cle: Passage[]; index: Index } | null = null

function indexer(ps: Passage[]): Index {
  const df = new Map<string, number>()
  const docs = ps.map((p) => {
    const ms = [...mots(p.titre), ...mots(p.titre), ...mots(p.texte), ...p.tags.flatMap(mots)]
    const tf = new Map<string, number>()
    for (const m of ms) tf.set(m, (tf.get(m) ?? 0) + 1)
    for (const m of tf.keys()) df.set(m, (df.get(m) ?? 0) + 1)
    return { p, tf, len: ms.length, propres: new Set(p.tags.flatMap(mots)) }
  })
  return { docs, df, moy: docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length) }
}

/** Les `k` passages les plus pertinents pour la requête (BM25, k1 = 1,4, b = 0,7). */
export function chercher(requete: string, ps: Passage[], k = 8): Trouve[] {
  // L'état du simulateur change à chaque appel : on n'indexe que la partie fixe une fois.
  const fixes = ps.filter((p) => p.id !== 'etat')
  if (!idx || idx.cle.length !== fixes.length || idx.cle[0] !== fixes[0]) idx = { cle: fixes, index: indexer(fixes) }
  const { docs, df, moy } = idx.index
  const base = mots(requete)
  const q = [...base, ...base.flatMap((m) => (SYNONYMES[m] ? mots(SYNONYMES[m]) : []))]
  const poids = new Map<string, number>()
  for (const m of q) poids.set(m, (poids.get(m) ?? 0) + (base.includes(m) ? 1 : 0.6))
  const N = docs.length
  const res: Trouve[] = []
  for (const d of docs) {
    let s = 0
    for (const [m, w] of poids) {
      const f = d.tf.get(m)
      if (!f) continue
      const n = df.get(m) ?? 0
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5))
      s += w * idf * ((f * 2.4) / (f + 1.4 * (0.3 + (0.7 * d.len) / moy)))
      if (d.propres.has(m)) s += 1.2 * w // nom propre du réseau cité dans l'alerte
    }
    if (s > 0) res.push({ p: d.p, score: s })
  }
  res.sort((a, b) => b.score - a.score)
  return res.slice(0, k)
}
