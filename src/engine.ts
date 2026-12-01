/**
 * Moteur du simulateur Technopuce : fonctions pures, sans état.
 *
 * Sources :
 *  - reference/baseline.json : dossier technique du 30/11/2026 verrouillé (jamais modifié).
 *  - reference/model7_export.json : points du modèle de coûts V7 de l'équipe, avec les décisions des 29 et
 *    30/11 (Afrique 100 % mer, Égypte par avion depuis Johannesburg, Inde 100 % mer), exportés par
 *    scripts/export_model7.py.
 *
 * Règle : entre deux points connus, interpolation linéaire ; hors des points, la valeur est bornée
 * au point extrême (aucune extrapolation).
 */
import baseline from '../reference/baseline.json'
import model7 from '../reference/model7_export.json'

export const B = baseline
export const M7 = model7

/** Origine d'un chiffre : codes du dossier + `SIM` pour une valeur produite par le simulateur. */
export type Origin = 'S' | 'M' | 'H' | 'C' | 'N' | 'D' | 'SIM' | 'LLM' | 'HIST'

export const ORIGIN_LABEL: Record<Origin, string> = {
  S: 'Sujet',
  M: 'Marché 2026',
  H: 'Hypothèse équipe',
  C: 'Choix équipe',
  N: 'n.c.',
  D: 'Dossier 30/11 (calcul équipe)',
  SIM: 'Simulateur',
  LLM: 'Rédigé par un modèle de langue, sources citées, chiffres contrôlés',
  HIST: 'Historique : événement réel, source publique citée',
}

// ---------------------------------------------------------------------------
// Outils
// ---------------------------------------------------------------------------

export interface Pt {
  x: number
  y: number
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Interpolation linéaire bornée aux points connus (points triés par x croissant). */
export function interp(points: readonly Pt[], x: number): number {
  if (points.length === 0) throw new Error('interp : aucun point')
  if (x <= points[0].x) return points[0].y
  const last = points[points.length - 1]
  if (x >= last.x) return last.y
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    if (x <= b.x) {
      const t = (x - a.x) / (b.x - a.x)
      return a.y + t * (b.y - a.y)
    }
  }
  return last.y
}

const sum = (xs: readonly number[]) => xs.reduce((s, v) => s + v, 0)

// ---------------------------------------------------------------------------
// Courbes (points du dossier et du modèle)
// ---------------------------------------------------------------------------

export const COURBES = {
  /** Afrique, coût total (M€) selon la part par mer, modèle V7 central. */
  afriqueCout: M7.afrique.courbe_part_mer.map((p) => ({ x: p.part, y: p.cout })),
  afriqueBZV: M7.afrique.courbe_part_mer.map((p) => ({ x: p.part, y: p.BZV })),
  afriqueJNB: M7.afrique.courbe_part_mer.map((p) => ({ x: p.part, y: p.JNB })),
  /** Inde, gain (M€) selon la part par mer, à 1 400 m² (dossier). */
  indeGainMer: B.inde.gain_selon_part_mer.map((p) => ({ x: p.part, y: p.gain })),
  /** Inde, gain (M€) selon la surface louée, à 100 % de mer (dossier). */
  indeGainSurface: B.inde.gain_selon_surface_m2.map((p) => ({ x: p.m2, y: p.gain })),
} as const

const ends = (pts: readonly Pt[]) => ({ min: pts[0].x, max: pts[pts.length - 1].x })

// ---------------------------------------------------------------------------
// Scénarios et leviers
// ---------------------------------------------------------------------------

export type ScenarioId = 'favorable' | 'central' | 'stress'

export const SCENARIOS: { id: ScenarioId; label: string; model7: 'ambitieux' | 'central' | 'prudent'; resume: string }[] = [
  { id: 'stress', label: 'Stress', model7: 'prudent', resume: 'Fret et tarifs régionaux chers' },
  { id: 'central', label: 'Central', model7: 'central', resume: 'Hypothèses du dossier' },
  { id: 'favorable', label: 'Favorable', model7: 'ambitieux', resume: 'Fret et tarifs régionaux bon marché' },
]
const M7_ID = Object.fromEntries(SCENARIOS.map((x) => [x.id, x.model7])) as Record<ScenarioId, 'ambitieux' | 'central' | 'prudent'>

/**
 * Leviers d'un scénario. Les trois premiers sont les choix du dossier (100 % mer Afrique et Inde, 1 400 m²), les
 * suivants les hypothèses de marché du modèle V7, bornées à ses valeurs favorable → stress.
 */
export interface Leviers {
  /** Scénario de départ (hypothèses non exposées : celles du modèle V7 pour ce scénario). */
  base: ScenarioId
  /** Part du tonnage Afrique acheminé par la mer (0–1). */
  merAfrique: number
  /** Part du tonnage Inde acheminé par la mer (0–1). */
  merInde: number
  /** Surface louée à Bhiwandi (m²). */
  surfaceM2: number
  /** Prix du fret maritime, multiplicateur (1 = central). Afrique et Inde. */
  fretMer: number
  /** Valeur d'une carte en stock (€) : coût du capital immobilisé pendant le transport maritime. */
  valeurCarte: number
  /** Remise du contrat aérien groupé sur le fret principal (0–1). */
  remiseAir: number
  /** Coût de passage au hub (€/kg). */
  coutHub: number
  /** Tarifs régionaux avion et route au départ des gateways, multiplicateur. */
  tarifsRegion: number
  /** Coûts fixes de l'entrepôt de Bhiwandi : loyer, exploitation 3PL, WMS (M€/an, à 1 400 m²). */
  fixesInde: number
}

export type LevierId = Exclude<keyof Leviers, 'base'>
export const LEVIER_IDS: LevierId[] = ['merAfrique', 'merInde', 'surfaceM2', 'fretMer', 'valeurCarte', 'remiseAir', 'coutHub', 'tarifsRegion', 'fixesInde']

const HV = M7.hypotheses.valeurs
const preset = (id: ScenarioId): Leviers => {
  const k = M7_ID[id]
  return {
    base: id,
    merAfrique: id === 'central' ? B.afrique.part_mer.cible : HV.merAfrique[k],
    merInde: B.inde.part_mer.cible,
    surfaceM2: B.inde.surface.louee_m2,
    fretMer: HV.fretMer[k],
    valeurCarte: HV.valeurCarte[k],
    remiseAir: HV.remiseAir[k],
    coutHub: HV.coutHub[k],
    tarifsRegion: HV.tarifsRegion[k],
    fixesInde: HV.fixesInde[k],
  }
}

/** Leviers de chaque scénario du modèle (central = réglage du dossier du 30/11). */
export const PRESETS: Record<ScenarioId, Leviers> = { stress: preset('stress'), central: preset('central'), favorable: preset('favorable') }
export const LEVIERS_V9: Leviers = PRESETS.central

const memes = (a: Leviers, b: Leviers) => a.base === b.base && LEVIER_IDS.every((k) => Math.abs(a[k] - b[k]) < 1e-9)
/** Vrai si les leviers sont exactement ceux de leur scénario de départ. */
export const estPreset = (l: Leviers) => memes(l, PRESETS[l.base])
export const memesLeviers = memes
/** Leviers modifiés par rapport au scénario de départ. */
export const leviersModifies = (l: Leviers) => LEVIER_IDS.filter((k) => Math.abs(l[k] - PRESETS[l.base][k]) > 1e-9)

const etendue = (vals: number[]) => ({ min: Math.min(...vals), max: Math.max(...vals) })

/** Bornes des leviers = étendue des points connus (dossier ou modèle). */
export const BORNES: Record<LevierId, { min: number; max: number }> = {
  merAfrique: ends(COURBES.afriqueCout),
  merInde: ends(COURBES.indeGainMer),
  surfaceM2: ends(COURBES.indeGainSurface),
  fretMer: etendue(Object.values(HV.fretMer)),
  valeurCarte: etendue(Object.values(HV.valeurCarte)),
  remiseAir: etendue(Object.values(HV.remiseAir)),
  coutHub: etendue(Object.values(HV.coutHub)),
  tarifsRegion: etendue(Object.values(HV.tarifsRegion)),
  fixesInde: etendue(Object.values(HV.fixesInde)),
}

// ---------------------------------------------------------------------------
// Sensibilités du modèle V7 aux hypothèses (écarts au central, exportés point par point)
// ---------------------------------------------------------------------------

type CleAf = 'fretMer' | 'remiseAir' | 'coutHub' | 'tarifsRegion' | 'valeurCarte'
const PARTS = M7.afrique.courbe_part_mer.map((p) => p.part)
const SENS_AF = Object.fromEntries(
  (Object.keys(M7.hypotheses.afrique) as CleAf[]).map((k) => [
    k,
    M7.hypotheses.afrique[k].map((p) => ({
      v: p.v,
      cout: PARTS.map((x, i) => ({ x, y: p.cout[i] })),
      BZV: PARTS.map((x, i) => ({ x, y: p.BZV[i] })),
      JNB: PARTS.map((x, i) => ({ x, y: p.JNB[i] })),
    })),
  ]),
) as Record<CleAf, { v: number; cout: Pt[]; BZV: Pt[]; JNB: Pt[] }[]>

/** Écart de coût Afrique (M€) dû aux hypothèses, à part de mer donnée : interpolation sur les deux axes, bornée. */
function ecartAfrique(l: Leviers | undefined, part: number, champ: 'cout' | 'BZV' | 'JNB'): number {
  if (!l) return 0
  let tot = 0
  for (const k of Object.keys(SENS_AF) as CleAf[]) {
    tot += interp(
      SENS_AF[k].map((p) => ({ x: p.v, y: interp(p[champ], part) })),
      l[k],
    )
  }
  return tot
}

const HI = M7.hypotheses.inde
const FRET_IN = HI.fretMer.map((p) => ({ x: p.v, y: p.par_part_mer }))
const VAL_IN = HI.valeurCarte.map((p) => ({ x: p.v, y: p.par_part_mer }))

// ---------------------------------------------------------------------------
// Afrique
// ---------------------------------------------------------------------------

export const afriqueTonnes = () => sum(B.afrique.pays.map((p) => p.kg_an)) / 1000
export const afriqueEnvoisAn = () => sum(B.afrique.pays.map((p) => p.envois_mois)) * 12

/** Coût actuel : envois par an × coût moyen d'un envoi CIP (M€). */
export const afriqueAvant = () => (afriqueEnvoisAn() * B.afrique.envoi_actuel.eur) / 1e6

/** Coût Afrique après gateways selon la part par mer (M€), aux hypothèses des leviers `l` (central si absent). */
export const afriqueApres = (partMer: number, l?: Leviers) => interp(COURBES.afriqueCout, partMer) + ecartAfrique(l, partMer, 'cout')

export const afriqueGateways = (partMer: number, l?: Leviers) => ({
  BZV: interp(COURBES.afriqueBZV, partMer) + ecartAfrique(l, partMer, 'BZV'),
  JNB: interp(COURBES.afriqueJNB, partMer) + ecartAfrique(l, partMer, 'JNB'),
})

/** Part de mer Afrique à partir de laquelle les gateways coûtent moins que l'existant (point mort). */
export function pointMortMer(l?: Leviers): number | null {
  const avant = afriqueAvant()
  const f = (p: number) => afriqueApres(p, l) - avant
  const { min, max } = ends(COURBES.afriqueCout)
  if (f(min) <= 0) return min
  if (f(max) > 0) return null
  let lo = min
  let hi = max
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2
    if (f(m) > 0) lo = m
    else hi = m
  }
  return hi
}

export type StatutMer = 'cible' | 'ok' | 'alerte'

const HYP_MARCHE = ['fretMer', 'valeurCarte', 'remiseAir', 'coutHub', 'tarifsRegion'] as const

/**
 * Seuil de part de mer Afrique sous lequel les gateways coûtent plus que l'existant : 28 % du dossier
 * aux hypothèses centrales, sinon le point mort recalculé avec les hypothèses du scénario.
 */
export function seuilMer(l?: Leviers): number {
  if (!l || HYP_MARCHE.every((k) => Math.abs(l[k] - PRESETS.central[k]) < 1e-9)) return B.afrique.part_mer.seuil_critique
  return pointMortMer(l) ?? 1
}

/** Statut de la part par mer Afrique : sous le seuil, la gateway coûte plus que l'existant. */
export function statutMerAfrique(partMer: number, l?: Leviers): StatutMer {
  if (partMer < seuilMer(l)) return 'alerte'
  if (partMer >= B.afrique.part_mer.cible) return 'cible'
  return 'ok'
}

// ---------------------------------------------------------------------------
// Inde
// ---------------------------------------------------------------------------

export const indeTonnes = () => sum(B.inde.villes.map((v) => v.kg_an)) / 1000
/** Un départ par semaine et par ville. */
export const indeDepartsAn = () => B.inde.villes.length * 52

/** Coût actuel : 3,20 €/kg × tonnage (M€). */
export const indeAvant = () => (B.inde.cout.cout_actuel_eur_kg * indeTonnes()) / 1000

/**
 * Gain Inde (M€). Le dossier donne deux courbes : selon la part par mer (à 1 400 m²) et selon la
 * surface (à 100 % de mer). La surface ne touche que les charges fixes (loyer, exploitation) et la mer
 * que les charges variables : les deux écarts s'additionnent autour du point retenu.
 */
export function indeGain(partMer: number, surfaceM2: number): number {
  const gMer = interp(COURBES.indeGainMer, partMer)
  const gSurf = interp(COURBES.indeGainSurface, surfaceM2)
  const gSurfRef = interp(COURBES.indeGainSurface, LEVIERS_V9.surfaceM2)
  return gMer + (gSurf - gSurfRef)
}

export const indeApres = (partMer: number, surfaceM2: number) => indeAvant() - indeGain(partMer, surfaceM2)

/** Écart Inde (M€) au coût actuel, hypothèses centrales du modèle déplacées par les leviers. */
function ajustInde(l: Leviers): number {
  return (
    -indeGain(l.merInde, l.surfaceM2) +
    l.merInde * (interp(FRET_IN, l.fretMer) + interp(VAL_IN, l.valeurCarte)) +
    (l.fixesInde - HV.fixesInde.central)
  )
}

/**
 * Écart Inde (M€) des scénarios stress et favorable, calé sur le dossier du 30/11 : budget publié
 * − 70 − écart Afrique du modèle. (Le modèle seul donne 0,387 et 0,568 M€ de gain : le dossier a
 * recalculé l'Inde à 100 % de mer à partir de la V9, d'où un écart d'environ 0,01 M€.)
 */
const DELTA_INDE: Record<Exclude<ScenarioId, 'central'>, number> = {
  stress: B.budget_scenarios.stress - B.budget_sujet.total - M7.scenarios.stress.delta_afrique,
  favorable: B.budget_scenarios.favorable - B.budget_sujet.total - M7.scenarios.favorable.delta_afrique,
}

/**
 * Écart Inde (M€). Central : courbes du dossier + écarts du modèle. Autre scénario : écart du dossier
 * pour ce scénario, déplacé de la même façon quand on s'écarte de ses valeurs.
 */
export function indeEcart(l: Leviers): number {
  if (l.base === 'central') return ajustInde(l)
  return DELTA_INDE[l.base] + ajustInde(l) - ajustInde(PRESETS[l.base])
}

// ---------------------------------------------------------------------------
// Budget
// ---------------------------------------------------------------------------

export interface Ligne {
  avant: number
  apres: number
  delta: number
}

export interface Budget {
  sujet: number
  plafond: number
  afrique: Ligne
  inde: Ligne
  total: number
  /** total − plafond (négatif = sous le plafond). */
  marge: number
  /** gain en % du budget sujet (positif = économie). */
  gainPct: number
  tonnesMer: { afrique: number; inde: number }
}

/** Budget = 70 + ΔAfrique + ΔInde. Londres n'est pas compté (gain sous réserve de l'accord VISA/MasterCard). */
export function budget(l: Leviers): Budget {
  const aAvant = afriqueAvant()
  const aApres = afriqueApres(l.merAfrique, l)
  const iAvant = indeAvant()
  const iApres = iAvant + indeEcart(l)
  const sujet = B.budget_sujet.total
  const total = sujet + (aApres - aAvant) + (iApres - iAvant)
  return {
    sujet,
    plafond: B.budget_scenarios.plafond,
    afrique: { avant: aAvant, apres: aApres, delta: aApres - aAvant },
    inde: { avant: iAvant, apres: iApres, delta: iApres - iAvant },
    total,
    marge: total - B.budget_scenarios.plafond,
    gainPct: (sujet - total) / sujet,
    tonnesMer: { afrique: l.merAfrique * afriqueTonnes(), inde: l.merInde * indeTonnes() },
  }
}

/** Budget d'un scénario : 70 + ΔAfrique + ΔInde, à ses leviers (modèle et dossier du 30/11). */
export function scenarioBudget(id: ScenarioId) {
  const b = budget(PRESETS[id])
  return { afrique: b.afrique.delta, inde: b.inde.delta, total: b.total }
}

// ---------------------------------------------------------------------------
// Délais et carbone : les deux autres faces de l'arbitrage (coût, délai, carbone)
// ---------------------------------------------------------------------------

/** Tonnage chiffré par gateway (rattachement du chiffrage, V9 + Égypte à Johannesburg). */
const T_CHIFFRAGE = { BZV: B.afrique.gateways.BZV.chiffrage.tonnes, JNB: B.afrique.gateways.JNB.chiffrage.tonnes }

export interface Delais {
  /** Transit principal moyen Shanghai → gateways, pondéré par le tonnage (jours). */
  afrique: number
  /** Même trajet tout en avion (référence « aujourd'hui »). */
  afriqueAvion: number
  /** Transit principal Shanghai → Bhiwandi, pondéré par la part par mer (jours). */
  inde: number
  indeAvion: number
  /** Londres : vol direct, délai maximal du sujet. */
  londres: number
}

/**
 * Délai de transit principal (jours), moyenne pondérée mer / avion. Jours du modèle V7 :
 * Durban 28 j mer / 5 j avion, Pointe-Noire 38 / 8, Inde 20 / 4 (mer 14–18 j + dédouanement).
 */
export function delais(l: Leviers): Delais {
  const hp = M7.afrique.hub_params
  const tot = T_CHIFFRAGE.BZV + T_CHIFFRAGE.JNB
  const moy = (p: number) =>
    (T_CHIFFRAGE.BZV * (p * hp.BZV.d_sea + (1 - p) * hp.BZV.d_air) + T_CHIFFRAGE.JNB * (p * hp.JNB.d_sea + (1 - p) * hp.JNB.d_air)) / tot
  const it = M7.hypotheses.inde_transit
  return {
    afrique: moy(l.merAfrique),
    afriqueAvion: moy(0),
    inde: l.merInde * it.d_sea + (1 - l.merInde) * it.d_air,
    indeAvion: it.d_air,
    londres: B.londres.delai_max_jours,
  }
}

/**
 * Points carbone du dossier (livrable 8, t CO2e par an). Afrique : 498 t à 100 % de mer, 8 497 t tout
 * en avion (« chaque tranche de 10 % qui repart en avion ajoute 800 t »). Inde : 132 t à 100 %, 1 053 t à
 * 60 % (« passer de 60 % à 100 % retire 921 t ») ; sous 60 %, la valeur reste bornée au point connu.
 */
const CO2 = {
  afrique: [
    { x: 0, y: B.durable.co2e_t.afrique[0] },
    { x: 1, y: B.durable.co2e_t.afrique[1] },
  ],
  inde: [
    { x: 0.6, y: B.durable.co2e_t.inde[1] + B.durable.inde_60_100_t },
    { x: 1, y: B.durable.co2e_t.inde[1] },
  ],
}

export interface Carbone {
  afrique: number
  inde: number
  londres: number
  total: number
  avant: number
  /** La part par mer Inde est sous le dernier point du dossier (60 %) : valeur bornée. */
  borneInde: boolean
}

export function carbone(l: Leviers): Carbone {
  const afrique = interp(CO2.afrique, l.merAfrique)
  const inde = interp(CO2.inde, l.merInde)
  const londres = B.durable.co2e_t.londres[1]
  return { afrique, inde, londres, total: afrique + inde + londres, avant: B.durable.co2e_t.total[0], borneInde: l.merInde < CO2.inde[0].x }
}

// ---------------------------------------------------------------------------
// Londres (hors budget)
// ---------------------------------------------------------------------------

/** Gain potentiel (M€) si une part `p` (0–1) du poste sécurisé est économisée. Non compté. */
export const londresGain = (p: number) => B.londres.gain_par_10pct_meur * (p / 0.1)

// ---------------------------------------------------------------------------
// Choix du site Inde
// ---------------------------------------------------------------------------

export type Poids = { cout: number; delai: number; marche: number; aerien: number }

export function scoreSite(site: string, poids: Poids = B.inde.sites.ponderation): number {
  const s = B.inde.sites.scores.find((x) => x.site === site)
  if (!s) throw new Error(`site inconnu : ${site}`)
  const tot = poids.cout + poids.delai + poids.marche + poids.aerien
  return (s.cout * poids.cout + s.delai * poids.delai + s.marche * poids.marche + s.aerien * poids.aerien) / tot
}
