/**
 * Moteur du simulateur Technopuce : fonctions pures, sans état.
 *
 * Sources :
 *  - reference/baseline.json : dossier V9 verrouillé (jamais modifié).
 *  - reference/model7_export.json : points du modèle de coûts V7 de l'équipe (scripts/export_model7.py).
 *
 * Règle : entre deux points connus, interpolation linéaire ; hors des points, la valeur est bornée
 * au point extrême (aucune extrapolation).
 */
import baseline from '../reference/baseline.json'
import model7 from '../reference/model7_export.json'

export const B = baseline
export const M7 = model7

/** Origine d'un chiffre : codes du dossier + `SIM` pour une valeur produite par le simulateur. */
export type Origin = 'S' | 'M' | 'H' | 'C' | 'N' | 'D' | 'SIM'

export const ORIGIN_LABEL: Record<Origin, string> = {
  S: 'Sujet',
  M: 'Marché 2026',
  H: 'Hypothèse équipe',
  C: 'Choix équipe',
  N: 'n.c.',
  D: 'Dossier V9 (calcul équipe)',
  SIM: 'Simulateur',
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
  /** Inde, gain (M€) selon la surface louée, à 60 % de mer (dossier). */
  indeGainSurface: B.inde.gain_selon_surface_m2.map((p) => ({ x: p.m2, y: p.gain })),
} as const

const ends = (pts: readonly Pt[]) => ({ min: pts[0].x, max: pts[pts.length - 1].x })

/** Bornes des leviers = étendue des points connus. */
export const BORNES = {
  merAfrique: ends(COURBES.afriqueCout),
  merInde: ends(COURBES.indeGainMer),
  surfaceM2: ends(COURBES.indeGainSurface),
}

// ---------------------------------------------------------------------------
// Leviers
// ---------------------------------------------------------------------------

export interface Leviers {
  /** Part du tonnage Afrique acheminé par la mer (0–1). */
  merAfrique: number
  /** Part du tonnage Inde acheminé par la mer (0–1). */
  merInde: number
  /** Surface louée à Bhiwandi (m²). */
  surfaceM2: number
}

export const LEVIERS_V9: Leviers = {
  merAfrique: B.afrique.part_mer.cible,
  merInde: B.inde.part_mer.cible,
  surfaceM2: B.inde.surface.louee_m2,
}

// ---------------------------------------------------------------------------
// Afrique
// ---------------------------------------------------------------------------

export const afriqueTonnes = () => sum(B.afrique.pays.map((p) => p.kg_an)) / 1000
export const afriqueEnvoisAn = () => sum(B.afrique.pays.map((p) => p.envois_mois)) * 12

/** Coût actuel : envois par an × coût moyen d'un envoi CIP (M€). */
export const afriqueAvant = () => (afriqueEnvoisAn() * B.afrique.envoi_actuel.eur) / 1e6

/** Coût Afrique après gateways selon la part par mer (M€). */
export const afriqueApres = (partMer: number) => interp(COURBES.afriqueCout, partMer)

export const afriqueGateways = (partMer: number) => ({
  BZV: interp(COURBES.afriqueBZV, partMer),
  JNB: interp(COURBES.afriqueJNB, partMer),
})

export type StatutMer = 'cible' | 'ok' | 'alerte'

/** Statut de la part par mer Afrique : sous 25 % la gateway coûte plus que l'existant. */
export function statutMerAfrique(partMer: number): StatutMer {
  if (partMer < B.afrique.part_mer.seuil_critique) return 'alerte'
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
 * surface (à 60 % de mer). La surface ne touche que les charges fixes (loyer, exploitation) et la mer
 * que les charges variables : les deux écarts s'additionnent autour du point retenu.
 */
export function indeGain(partMer: number, surfaceM2: number): number {
  const gMer = interp(COURBES.indeGainMer, partMer)
  const gSurf = interp(COURBES.indeGainSurface, surfaceM2)
  const gSurfRef = interp(COURBES.indeGainSurface, LEVIERS_V9.surfaceM2)
  return gMer + (gSurf - gSurfRef)
}

export const indeApres = (partMer: number, surfaceM2: number) => indeAvant() - indeGain(partMer, surfaceM2)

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
  const aApres = afriqueApres(l.merAfrique)
  const iAvant = indeAvant()
  const iApres = indeApres(l.merInde, l.surfaceM2)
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

export type ScenarioId = 'favorable' | 'central' | 'stress'

export const SCENARIOS: { id: ScenarioId; label: string; model7: string }[] = [
  { id: 'favorable', label: 'Favorable', model7: 'ambitieux' },
  { id: 'central', label: 'Central', model7: 'central' },
  { id: 'stress', label: 'Stress', model7: 'prudent' },
]

/** Budget d'un scénario du dossier, recalculé depuis le modèle V7 : 70 + ΔAfrique + ΔInde. */
export function scenarioBudget(id: ScenarioId) {
  if (id === 'central') {
    // Central = réglage V9 : écart Inde du dossier (0,335) plutôt que l'arrondi du modèle (0,3345).
    const b = budget(LEVIERS_V9)
    return { afrique: b.afrique.delta, inde: b.inde.delta, total: b.total }
  }
  const s = M7.scenarios[id]
  return {
    afrique: s.delta_afrique,
    inde: s.delta_inde,
    total: B.budget_sujet.total + s.delta_afrique + s.delta_inde,
  }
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
