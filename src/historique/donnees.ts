/**
 * Historique des perturbations : CSV sourcés (reference/historique/) et lignes importées par l'équipe.
 * Les statistiques sont calculées ici (fonctions pures) ; le modèle de langue ne fait que les interpréter.
 */
import evenementsCsv from '../../reference/historique/evenements.csv?raw'
import changeCsv from '../../reference/historique/change_mensuel.csv?raw'
import saisonCsv from '../../reference/historique/saisonnalite.csv?raw'

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** Lecteur CSV minimal (RFC 4180 : guillemets, virgules et retours à la ligne dans les champs). Séparateur , ou ; détecté. */
export function lireCsv(texte: string): Record<string, string>[] {
  const t = texte.replace(/^﻿/, '')
  const entete = t.split(/\r?\n/, 1)[0] ?? ''
  const sep = (entete.match(/;/g)?.length ?? 0) > (entete.match(/,/g)?.length ?? 0) ? ';' : ','
  const lignes: string[][] = []
  let champ = ''
  let ligne: string[] = []
  let guill = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (guill) {
      if (c === '"' && t[i + 1] === '"') (champ += '"'), i++
      else if (c === '"') guill = false
      else champ += c
    } else if (c === '"') guill = true
    else if (c === sep) ligne.push(champ), (champ = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      ligne.push(champ)
      if (ligne.some((x) => x !== '')) lignes.push(ligne)
      ligne = []
      champ = ''
    } else champ += c
  }
  if (champ !== '' || ligne.length) ligne.push(champ), lignes.push(ligne)
  const [tete, ...corps] = lignes
  if (!tete) return []
  const cles = tete.map((x) => x.trim())
  return corps.map((l) => Object.fromEntries(cles.map((k, i) => [k, (l[i] ?? '').trim()])))
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Evenement {
  id: string
  debut: string
  fin: string | null
  risque: string
  categorie: string
  lieu: string
  points: string[]
  titre: string
  duree: number | null
  retard: number | null
  hausseFret: number | null
  mesure: string
  source: string
  url: string
  /** Ligne importée par l'équipe (CSV) plutôt que sourcée dans le dépôt. */
  importe: boolean
}

export interface Saison {
  id: string
  type: 'nouvel_an_chinois' | 'saison'
  debut: string
  fin: string
  lieu: string
  points: string[]
  titre: string
  effet: string
  source: string
  url: string
}

export type Devise = 'inr' | 'zar' | 'cny' | 'usd'
export interface MoisChange {
  mois: string
  eur: Record<Devise, number>
}

const nb = (s: string | undefined) => {
  if (!s) return null
  const v = Number(s.replace(',', '.'))
  return Number.isFinite(v) ? v : null
}

const versEvenement = (r: Record<string, string>, importe: boolean): Evenement | null => {
  if (!r.id || !/^\d{4}-\d{2}-\d{2}$/.test(r.date_debut ?? '') || !r.titre) return null
  return {
    id: r.id,
    debut: r.date_debut,
    fin: /^\d{4}-\d{2}-\d{2}$/.test(r.date_fin ?? '') ? r.date_fin : null,
    risque: (r.risque || 'HD').toUpperCase(),
    categorie: r.categorie ?? '',
    lieu: r.lieu ?? '',
    points: (r.points ?? '').split(/[;|]/).map((x) => x.trim()).filter(Boolean),
    titre: r.titre,
    duree: nb(r.duree_jours),
    retard: nb(r.retard_jours),
    hausseFret: nb(r.hausse_fret_pct),
    mesure: r.mesure ?? '',
    source: r.source ?? (importe ? 'Import de l’équipe' : ''),
    url: r.url ?? '',
    importe,
  }
}

export const EVENEMENTS_SOURCES: Evenement[] = lireCsv(evenementsCsv)
  .map((r) => versEvenement(r, false))
  .filter((e): e is Evenement => !!e)

export const SAISONS: Saison[] = lireCsv(saisonCsv).map((r) => ({
  id: r.id,
  type: r.type as Saison['type'],
  debut: r.debut,
  fin: r.fin,
  lieu: r.lieu,
  points: r.points.split(';').filter(Boolean),
  titre: r.titre,
  effet: r.effet,
  source: r.source,
  url: r.url,
}))

export const CHANGE: MoisChange[] = lireCsv(changeCsv).map((r) => ({
  mois: r.mois,
  eur: { inr: Number(r.eur_inr), zar: Number(r.eur_zar), cny: Number(r.eur_cny), usd: Number(r.eur_usd) },
}))

// ---------------------------------------------------------------------------
// Import de l'équipe (gardé dans le navigateur)
// ---------------------------------------------------------------------------

const CLE = 'technopuce.historique.import.v1'
export const COLONNES = ['id', 'date_debut', 'date_fin', 'risque', 'categorie', 'lieu', 'points', 'titre', 'duree_jours', 'retard_jours', 'hausse_fret_pct', 'mesure', 'source', 'url']

export function lireImport(): Evenement[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLE) ?? '[]')
    return Array.isArray(v) ? v.map((r) => versEvenement(r, true)).filter((e): e is Evenement => !!e) : []
  } catch {
    return []
  }
}

/** Analyse un CSV importé : lignes valides et nombre de lignes rejetées. */
export function analyserImport(texte: string): { lignes: Record<string, string>[]; rejetees: number } {
  const brut = lireCsv(texte)
  const lignes = brut.filter((r) => versEvenement(r, true))
  return { lignes, rejetees: brut.length - lignes.length }
}

export function ecrireImport(lignes: Record<string, string>[]) {
  try {
    localStorage.setItem(CLE, JSON.stringify(lignes))
  } catch {
    /* stockage indisponible */
  }
}

// ---------------------------------------------------------------------------
// Statistiques (calculées, jamais demandées au modèle)
// ---------------------------------------------------------------------------

export const AUJOURDHUI = new Date()
const jour = (s: string) => new Date(`${s}T00:00:00Z`).getTime()

/** Groupes suivis par la prévision : risques du registre et deux familles hors registre. */
export const GROUPES: { id: string; titre: string; court: string; registre: boolean }[] = [
  { id: 'R1', titre: 'Durban et corridor sud-africain', court: 'Durban', registre: true },
  { id: 'R2', titre: 'Mer Rouge, Suez, Bab el-Mandeb', court: 'Mer Rouge, Suez', registre: true },
  { id: 'R7', titre: 'Tarifs et change', court: 'Tarifs et change', registre: true },
  { id: 'R10', titre: 'Import Chine → Inde', court: 'Import Inde', registre: true },
  { id: 'R12', titre: 'Malacca et Ormuz', court: 'Malacca, Ormuz', registre: true },
  { id: 'PROD', titre: 'Départ de Chine (usines, ports)', court: 'Départ Chine', registre: false },
  { id: 'PAYS', titre: 'Risque pays Afrique', court: 'Pays Afrique', registre: false },
  { id: 'INDE', titre: 'Ports et routes en Inde', court: 'Logistique Inde', registre: false },
]

/** Groupe d'un événement : son risque, ou une famille hors registre selon la catégorie. */
export const groupeDe = (e: Evenement) => {
  if (e.risque !== 'HD') return e.risque
  if (e.categorie === 'risque pays') return 'PAYS'
  if (e.categorie === 'production' || e.points.includes('shanghai')) return 'PROD'
  if (e.points.some((p) => ['nhava-sheva', 'bhiwandi', 'bom'].includes(p))) return 'INDE'
  return 'HD'
}

/** Crise toujours en cours (fin non vérifiée) : tracée jusqu'à aujourd'hui. Sans date de fin sinon : ponctuelle. */
export const enCoursEv = (e: Evenement) => !e.fin && /fin non vérifiée/.test(e.mesure)

export interface StatGroupe {
  id: string
  n: number
  /** Années couvertes par l'historique (du premier janvier de la première année à aujourd'hui). */
  annees: number
  /** Événements par an. */
  frequence: number
  /** Probabilité d'au moins un événement sur 12 mois (loi de Poisson sur la fréquence observée). */
  p12: number
  dureeMediane: number | null
  dureeMax: number | null
  retardMax: number | null
  dernier: Evenement | null
}

const mediane = (xs: number[]) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function statistiques(evs: Evenement[]): { periode: { debut: string; annees: number }; groupes: StatGroupe[] } {
  const premier = evs.reduce((m, e) => (e.debut < m ? e.debut : m), evs[0]?.debut ?? '2020-01-01')
  const debut = `${premier.slice(0, 4)}-01-01`
  const annees = (AUJOURDHUI.getTime() - jour(debut)) / (365.25 * 86400000)
  const groupes = GROUPES.map((g) => {
    const es = evs.filter((e) => groupeDe(e) === g.id)
    const frequence = es.length / annees
    const durees = es.map((e) => e.duree).filter((x): x is number => x != null)
    const retards = es.map((e) => e.retard).filter((x): x is number => x != null)
    return {
      id: g.id,
      n: es.length,
      annees,
      frequence,
      p12: 1 - Math.exp(-frequence),
      dureeMediane: mediane(durees),
      dureeMax: durees.length ? Math.max(...durees) : null,
      retardMax: retards.length ? Math.max(...retards) : null,
      dernier: es.reduce<Evenement | null>((m, e) => (!m || e.debut > m.debut ? e : m), null),
    }
  })
  return { periode: { debut, annees }, groupes }
}

export interface StatChange {
  devise: Devise
  dernier: MoisChange
  /** Variation de l'euro sur 3 mois glissants (%) : négatif = l'euro baisse face à la devise. */
  baisses3m: { p50: number; p90: number; max: number; mois: string }
  /** Nombre de fenêtres de 3 mois où l'euro a perdu au moins 5 %. */
  baissesFortes: number
  fenetres: number
  /** Volatilité mensuelle (écart-type des variations, %). */
  volatilite: number
}

export function statChange(d: Devise): StatChange {
  const v = CHANGE.map((m) => m.eur[d])
  const var3 = v.slice(3).map((x, i) => ({ pct: (x / v[i] - 1) * 100, mois: CHANGE[i + 3].mois }))
  const baisses = var3.map((x) => -x.pct).sort((a, b) => a - b)
  const q = (p: number) => baisses[Math.min(baisses.length - 1, Math.floor(p * baisses.length))]
  const pire = var3.reduce((m, x) => (x.pct < m.pct ? x : m))
  const mens = v.slice(1).map((x, i) => (x / v[i] - 1) * 100)
  const moy = mens.reduce((s, x) => s + x, 0) / mens.length
  const vol = Math.sqrt(mens.reduce((s, x) => s + (x - moy) ** 2, 0) / mens.length)
  return {
    devise: d,
    dernier: CHANGE[CHANGE.length - 1],
    baisses3m: { p50: q(0.5), p90: q(0.9), max: -pire.pct, mois: pire.mois },
    baissesFortes: var3.filter((x) => x.pct <= -5).length,
    fenetres: var3.length,
    volatilite: vol,
  }
}

/** Douze prochains mois, au format AAAA-MM, à partir du mois courant. */
export function douzeMois(d = AUJOURDHUI): string[] {
  return Array.from({ length: 12 }, (_, k) => {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1))
    return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`
  })
}
