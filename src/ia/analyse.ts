/**
 * Cellule de crise : une alerte en texte libre → analyse par un modèle de langue, ancrée dans le dossier.
 *
 * 1. Recherche (RAG) : les passages du dossier les plus proches de l'alerte, plus l'état du simulateur.
 * 2. Modèle de langue (OpenRouter, via le relais local) : réponse JSON structurée, qui cite ses sources.
 * 3. Moteur : les montants des plans de repli sont calculés par le simulateur, jamais par le modèle.
 * 4. Contrôle : chaque chiffre écrit par le modèle est cherché dans les sources, l'alerte et le moteur.
 */
import { B, budget, type Leviers } from '../engine'
import { RISKS, impact, meilleur, valid, type Params, type RiskId } from '../disruption'
import { GEOMS } from '../flows'
import { analyser } from '../parser'
import { SCHEMA_PAYS } from '../schemaAfrique'
import { ARBRE, corpus, KPIS, NOEUDS_ARBRE, POINTS, type Passage } from './corpus'
import { chercher } from './rag'

export type RisqueId = `R${number}` | 'hors_dossier'

export type Intensite = 'moderee' | 'forte' | 'extreme'
export const INTENSITES: { id: Intensite; label: string; guide: string }[] = [
  { id: 'moderee', label: 'Modérée', guide: 'perturbation limitée : courte, un seul maillon touché, hausses modestes' },
  { id: 'forte', label: 'Forte', guide: 'perturbation sérieuse : plusieurs semaines, effets en cascade probables' },
  { id: 'extreme', label: 'Extrême', guide: 'pire cas crédible : plusieurs mois, plusieurs maillons touchés, capacités tendues ; plausible, jamais apocalyptique' },
]

/** Ce que l'on demande au modèle : analyser une alerte réelle, ou imaginer puis analyser une crise. */
/** Cotation d'un risque : niveaux 0 (faible) à 2 (élevé). */
export interface Cotation {
  p: number
  i: number
}
export const NIVEAUX_P = ['faible', 'moyenne', 'élevée']
export const NIVEAUX_I = ['faible', 'moyen', 'élevé']

export type Mission =
  | { type: 'alerte'; texte: string }
  | { type: 'generation'; risque: string; intensite: Intensite; cotation?: Cotation; /** Paramètres saisis par l'équipe, repris tels quels. */ imposes?: Record<string, number> }

export interface Resultat {
  /** Crise décrite : résumé de l'alerte, ou dépêche fictive imaginée par le modèle. */
  scenario: string
  titre: string
  risque: RisqueId
  gravite: number
  confiance: number
  analyse: string
  points_touches: string[]
  parametres: { debut: number | null; duree: number | null; retard: number | null; hausse_mer: number | null; hausse_fret: number | null; baisse_euro: number | null }
  extraits: { parametre: string; citation: string }[]
  plan_recommande: string | null
  justification_plan: string
  questions: string[]
  signaux: string[]
  /** Nœuds de l'arbre de réflexion concernés (« branche.noeud »). */
  branches: string[]
  /** Indicateurs du dossier à suivre, avec la raison. */
  indicateurs: { id: string; pourquoi: string }[]
  /** Garde-fous : identifiants proposés par le modèle puis écartés (hors des listes fermées). */
  ecartes?: { points: number; branches: number; indicateurs: number; plan: boolean }
}

export interface Source {
  n: number
  p: Passage
  score: number | null
}

// ---------------------------------------------------------------------------
// Schéma de réponse (sorties structurées OpenRouter)
// ---------------------------------------------------------------------------

const nul = (t: string) => ({ type: [t, 'null'] })
export const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['scenario', 'titre', 'risque', 'gravite', 'confiance', 'analyse', 'branches', 'indicateurs', 'points_touches', 'parametres', 'extraits', 'plan_recommande', 'justification_plan', 'questions', 'signaux'],
  properties: {
    scenario: { type: 'string', description: 'Dépêche de la crise : résumé de l’alerte, ou crise imaginée (2 à 3 phrases).' },
    titre: { type: 'string', description: 'Titre de la note de crise, 90 caractères au plus.' },
    risque: { type: 'string', description: 'Identifiant du risque du dossier (R1 à R12) ou hors_dossier.' },
    gravite: { type: 'integer', description: '1 (faible) à 5 (critique) pour le réseau Technopuce.' },
    confiance: { type: 'number', description: '0 à 1 : certitude du rattachement au risque.' },
    analyse: { type: 'string', description: '3 à 5 phrases, citations [S1]… obligatoires, aucun chiffre hors des sources ou de l’alerte.' },
    branches: { type: 'array', items: { type: 'string' }, description: 'Nœuds de l’arbre de réflexion concernés, identifiants « branche.noeud ».' },
    indicateurs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'pourquoi'],
        properties: { id: { type: 'string' }, pourquoi: { type: 'string' } },
      },
      description: 'Indicateurs du dossier à suivre (identifiants de la liste), 2 à 4.',
    },
    points_touches: { type: 'array', items: { type: 'string' }, description: 'Identifiants des points du réseau directement touchés.' },
    parametres: {
      type: 'object',
      additionalProperties: false,
      required: ['debut', 'duree', 'retard', 'hausse_mer', 'hausse_fret', 'baisse_euro'],
      properties: { debut: nul('integer'), duree: nul('integer'), retard: nul('integer'), hausse_mer: nul('number'), hausse_fret: nul('number'), baisse_euro: nul('number') },
    },
    extraits: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['parametre', 'citation'],
        properties: { parametre: { type: 'string' }, citation: { type: 'string' } },
      },
    },
    plan_recommande: nul('string'),
    justification_plan: { type: 'string' },
    questions: { type: 'array', items: { type: 'string' } },
    signaux: { type: 'array', items: { type: 'string' } },
  },
} as const

// ---------------------------------------------------------------------------
// Contexte
// ---------------------------------------------------------------------------

/** Semaine ISO de la date du jour (le paramètre « début » est une semaine de l'année). */
export function semaineCourante(d = new Date()): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const j = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - j)
  const an = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return Math.ceil(((t.getTime() - an.getTime()) / 86400000 + 1) / 7)
}

/** Passages envoyés au modèle : l'état du simulateur, les chocs rejouables, puis les plus pertinents. */
export function sources(alerte: string, l: Leviers, k = 9): Source[] {
  const tous = corpus(l)
  const trouves = chercher(alerte, tous, k)
  const toujours = ['etat', 'choc:R1', 'choc:R2', 'choc:R7', 'kpis']
    .filter((id) => !trouves.some((t) => t.p.id === id))
    .map((id) => ({ p: tous.find((p) => p.id === id)!, score: null as number | null }))
  return [...trouves.map((t) => ({ p: t.p, score: t.score as number | null })), ...toujours].map((s, i) => ({ n: i + 1, ...s }))
}

const SYSTEME = `Tu es l'analyste de crise supply chain de Technopuce (cartes à puce produites à Shanghai et Singapour, livrées en Afrique, en Inde et à Londres). Tu reçois une alerte (dépêche, message d'un transporteur, note de veille) et des extraits numérotés du dossier de l'équipe.

Règles :
- Réponds en français, ton factuel de cellule de crise, sans emoji ni formule de politesse.
- Appuie chaque affirmation sur les extraits : cite-les entre crochets, par exemple [S3]. N'invente aucune source.
- N'écris aucun chiffre qui ne figure ni dans l'alerte ni dans les extraits. Les montants des plans de repli sont calculés par le simulateur, ne les estime pas.
- Rattache l'alerte au risque du dossier le plus proche (R1 à R12), ou « hors_dossier » si aucun ne convient. Seuls R1, R2 et R7 sont rejouables : pour eux, remplis les paramètres que l'alerte permet d'établir et laisse les autres à null. Le début est une semaine de l'année (1 à 52) : « dès maintenant » ou « cette semaine » = semaine courante, « la semaine prochaine » = semaine courante + 1.
- Pour chaque paramètre rempli, ajoute dans « extraits » la citation exacte de l'alerte qui le justifie.
- points_touches : uniquement des identifiants de la liste fournie, les points directement touchés (pas les destinations en aval, le simulateur les propage).
- plan_recommande : l'identifiant d'un plan du choc concerné (R1 : air, attendre, port ; R2 : cap, air ; R7 : controle, subir), ou null. Justifie ce choix en une ou deux phrases sourcées, sans montant.
- L'équipe raisonne avec un arbre de réflexion (fourni) : dans « branches », liste les nœuds concernés par l'alerte (identifiants « branche.noeud »), du plus au moins important, 2 à 5.
- indicateurs : 2 à 4 indicateurs du dossier (identifiants de la liste fournie) à surveiller pendant la crise, chacun avec une raison courte liée à l'alerte.
- questions : 2 ou 3 questions précises à poser au transporteur ou au partenaire. signaux : 2 ou 3 signaux à surveiller dans les jours qui viennent.
- Réponds uniquement par l'objet JSON demandé.`

/** Requête de recherche dans le dossier pour une mission. */
export function requete(m: Mission): string {
  if (m.type === 'alerte') return m.texte
  const r = B.risques.find((x) => x.id === m.risque)
  return r ? `${r.titre} ${r.flux} ${r.parade_dossier}` : m.risque
}

function consigne(m: Mission): string {
  if (m.type === 'alerte') {
    return `ALERTE À ANALYSER (dans « scenario », résume-la en une phrase)
"""
${m.texte.trim().slice(0, 6000)}
"""`
  }
  const r = B.risques.find((x) => x.id === m.risque)!
  const i = INTENSITES.find((x) => x.id === m.intensite)!
  const choc = m.risque in RISKS ? RISKS[m.risque as RiskId] : null
  return `MISSION : CRISE SIMULÉE
Imagine une crise réaliste pour le risque ${r.id} du registre, « ${r.titre} » (flux : ${r.flux}), ${m.imposes ? 'aux paramètres fixés par l’équipe (ci-dessous)' : `d'intensité ${i.label.toLowerCase()} : ${i.guide}`}.${
    m.cotation
      ? `
L'équipe a recoté ce risque : probabilité ${NIVEAUX_P[m.cotation.p]}, impact ${NIVEAUX_I[m.cotation.i]} (dossier : probabilité ${r.probabilite.toLowerCase()}, impact ${r.impact.toLowerCase()}). Tiens compte de cette nouvelle cotation pour la gravité et le ton, et mentionne-la dans l'analyse.`
      : ''
  }
1. Dans « scenario », rédige la dépêche fictive de cette crise en 2 à 3 phrases : date, lieu précis du réseau Technopuce, cause, durée annoncée, ampleur. Elle doit être plausible au regard des extraits.
2. Analyse ensuite cette crise comme une alerte réelle, avec risque = ${r.id}. Si des extraits « Historique » sont fournis, appuie-toi sur ces précédents réels et cite-les.
${
  choc && m.imposes
    ? `3. Les paramètres sont FIXÉS par l'équipe : ${choc.params.map((p) => `${p.id} = ${m.imposes![p.id]} ${p.id === 'debut' ? '(semaine)' : p.unit}`).join(', ')}. Reprends-les exactement dans « parametres », écris-les dans le scénario, et cite dans « extraits » la phrase du scénario qui porte chacun. Juge leur gravité au regard des précédents historiques fournis.`
    : choc
    ? `3. Les amplitudes (${choc.params.map((p) => `${p.id} de ${p.min} à ${p.max} ${p.unit}`).join(', ')}) sont des hypothèses de la crise simulée : calibre-les sur les précédents historiques fournis quand il y en a (modérée : proche de la médiane observée ; forte : haut de la fourchette ; extrême : au niveau du maximum observé ou légèrement au-delà), dans les bornes du choc, écris-les dans le scénario, et cite dans « extraits » la phrase du scénario qui porte chacune. Début entre la semaine courante + 1 et + 6.`
    : '3. Ce risque n’est pas rejouable : laisse tous les paramètres à null.'
}`
}

export function messages(mission: Mission | string, src: Source[]): { role: 'system' | 'user'; content: string }[] {
  const m: Mission = typeof mission === 'string' ? { type: 'alerte', texte: mission } : mission
  const extraits = src.map((s) => `[S${s.n}] ${s.p.titre} (${s.p.source})\n${s.p.texte}`).join('\n\n')
  const points = POINTS.map((p) => `${p.id} = ${p.nom}`).join(' ; ')
  const arbre = ARBRE.branches.map((b) => `${b.titre} : ${b.noeuds.map((n) => `${b.id}.${n.id} = ${n.titre}`).join(' ; ')}`).join('\n')
  const kpis = KPIS.map((k) => `${k.id} (cible ${k.cible})`).join(' ; ')
  const user = `Semaine courante : S${semaineCourante()}.

EXTRAITS DU DOSSIER
${extraits}

POINTS DU RÉSEAU (identifiants autorisés pour points_touches)
${points}

ARBRE DE RÉFLEXION DE L'ÉQUIPE — « ${ARBRE.question} »
${arbre}

INDICATEURS DU DOSSIER (identifiants autorisés pour indicateurs)
${kpis}

FORMAT DE RÉPONSE
Objet JSON avec exactement les clés : scenario, titre, risque, gravite, confiance, analyse, branches, indicateurs [{id, pourquoi}], points_touches, parametres {debut, duree, retard, hausse_mer, hausse_fret, baisse_euro}, extraits [{parametre, citation}], plan_recommande, justification_plan, questions, signaux.

${consigne(m)}`
  return [
    { role: 'system', content: SYSTEME },
    { role: 'user', content: user },
  ]
}

// ---------------------------------------------------------------------------
// Appel en flux
// ---------------------------------------------------------------------------

export interface Statut {
  actif: boolean
  modele: string
}

export async function statut(): Promise<Statut> {
  try {
    const r = await fetch('/api/ia/statut')
    if (!r.ok) return { actif: false, modele: '' }
    return (await r.json()) as Statut
  } catch {
    return { actif: false, modele: '' }
  }
}

export interface Flux {
  texte: string
  reflexion: number
  modele: string | null
}

/** Envoie la requête et suit le flux SSE. `onFlux` reçoit le texte cumulé. */
export async function appeler(msgs: ReturnType<typeof messages>, onFlux: (f: Flux) => void, signal: AbortSignal, schema: object = SCHEMA): Promise<Flux> {
  const r = await fetch('/api/ia', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: msgs, schema }),
    signal,
  })
  if (!r.ok || !r.body) {
    const e = await r.json().catch(() => ({ erreur: `HTTP ${r.status}` }))
    throw new Error(e.erreur ?? `HTTP ${r.status}`)
  }
  const f: Flux = { texte: '', reflexion: 0, modele: null }
  const lecteur = r.body.getReader()
  const dec = new TextDecoder()
  let tampon = ''
  for (;;) {
    const { done, value } = await lecteur.read()
    if (done) break
    tampon += dec.decode(value, { stream: true })
    const lignes = tampon.split('\n')
    tampon = lignes.pop() ?? ''
    for (const l of lignes) {
      const t = l.trim()
      if (!t.startsWith('data:')) continue
      const d = t.slice(5).trim()
      if (d === '[DONE]') continue
      try {
        const j = JSON.parse(d)
        if (j.error) throw new Error(j.error.message ?? 'erreur du modèle')
        f.modele ??= j.model ?? null
        const delta = j.choices?.[0]?.delta
        if (delta?.content) f.texte += delta.content
        if (delta?.reasoning) f.reflexion += delta.reasoning.length
        onFlux({ ...f })
      } catch (e) {
        if ((e as Error).message && !(e instanceof SyntaxError)) throw e
      }
    }
  }
  return f
}

/** Texte de l'analyse en cours de rédaction, extrait du JSON partiel. */
export function analysePartielle(json: string): string {
  const m = json.match(/"analyse"\s*:\s*"((?:[^"\\]|\\.)*)/)
  if (!m) return ''
  let s = m[1]
  if (s.endsWith('\\')) s = s.slice(0, -1)
  try {
    return JSON.parse(`"${s}"`)
  } catch {
    return s.replace(/\\n/g, '\n').replace(/\\"/g, '"')
  }
}

// ---------------------------------------------------------------------------
// Lecture et nettoyage de la réponse
// ---------------------------------------------------------------------------

const PLANS: Record<RiskId, string[]> = { R1: ['air', 'attendre', 'port'], R2: ['cap', 'air'], R7: ['controle', 'subir'] }
const IDS_POINTS = new Set(POINTS.map((p) => p.id))
const IDS_ARBRE = new Set(NOEUDS_ARBRE.map((n) => n.id))
const IDS_KPI = new Set(KPIS.map((k) => k.id))
const PAR_NOM = new Map(POINTS.map((p) => [p.nom.toLowerCase(), p.id]))

const entier = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)
const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
/** Confiance ramenée entre 0 et 1 (certains modèles répondent sur 5 ou sur 100). */
const confiance = (v: number | null) => (v == null ? 0.5 : v <= 1 ? Math.max(0, v) : v <= 5 ? v / 5 : Math.min(1, v / 100))
const texte = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function lire(brut: string): Resultat {
  const t = brut.replace(/^```(?:json)?/m, '').replace(/```\s*$/m, '')
  const a = t.indexOf('{')
  const z = t.lastIndexOf('}')
  if (a < 0 || z <= a) throw new Error('Réponse du modèle illisible (pas de JSON).')
  const j = JSON.parse(t.slice(a, z + 1))
  const risque = /^R(1[0-2]|[1-9])$/.test(j.risque) ? (j.risque as RisqueId) : 'hors_dossier'
  const p = j.parametres ?? {}
  const plan = typeof j.plan_recommande === 'string' && risque in PLANS && PLANS[risque as RiskId].includes(j.plan_recommande) ? j.plan_recommande : null
  const brutsPoints = Array.isArray(j.points_touches) ? j.points_touches : []
  const points = brutsPoints
    .map((x: unknown) => (typeof x === 'string' ? (IDS_POINTS.has(x) ? x : PAR_NOM.get(x.toLowerCase()) ?? null) : null))
    .filter((x: string | null): x is string => !!x)
  const brutsBranches = Array.isArray(j.branches) ? j.branches : []
  const brutsKpi = Array.isArray(j.indicateurs) ? j.indicateurs : []
  const branches = [...new Set<string>(brutsBranches.filter((x: unknown) => typeof x === 'string' && IDS_ARBRE.has(x)))].slice(0, 6)
  const indicateurs = brutsKpi
    .filter((x: { id?: unknown }) => typeof x?.id === 'string' && IDS_KPI.has(x.id))
    .map((x: { id: string; pourquoi?: unknown }) => ({ id: x.id, pourquoi: texte(x.pourquoi, 300) }))
    .slice(0, 4)
  return {
    scenario: texte(j.scenario, 1200),
    titre: texte(j.titre, 140) || 'Analyse de l’alerte',
    risque,
    gravite: Math.min(5, Math.max(1, entier(j.gravite) ?? 3)),
    confiance: confiance(nombre(j.confiance)),
    analyse: texte(j.analyse, 3000),
    points_touches: [...new Set<string>(points)],
    parametres: {
      debut: entier(p.debut),
      duree: entier(p.duree),
      retard: entier(p.retard),
      hausse_mer: nombre(p.hausse_mer),
      hausse_fret: nombre(p.hausse_fret),
      baisse_euro: nombre(p.baisse_euro),
    },
    extraits: (Array.isArray(j.extraits) ? j.extraits : [])
      .filter((e: { parametre?: unknown; citation?: unknown }) => typeof e?.parametre === 'string' && typeof e?.citation === 'string')
      .slice(0, 8),
    plan_recommande: plan,
    justification_plan: texte(j.justification_plan, 800),
    questions: (Array.isArray(j.questions) ? j.questions : []).map((x: unknown) => texte(x, 300)).filter(Boolean).slice(0, 4),
    signaux: (Array.isArray(j.signaux) ? j.signaux : []).map((x: unknown) => texte(x, 300)).filter(Boolean).slice(0, 4),
    branches,
    indicateurs,
    ecartes: {
      points: brutsPoints.length - points.length,
      branches: brutsBranches.filter((x: unknown) => !(typeof x === 'string' && IDS_ARBRE.has(x))).length,
      indicateurs: brutsKpi.filter((x: { id?: unknown }) => !(typeof x?.id === 'string' && IDS_KPI.has(x.id))).length,
      plan: typeof j.plan_recommande === 'string' && !plan,
    },
  }
}

/** Paramètres du choc rejouable retenus (bornés), ou null si le risque n'est pas rejouable. */
export function paramsChoc(r: Resultat): { risk: RiskId; params: Params } | null {
  if (!(r.risque in RISKS)) return null
  const risk = r.risque as RiskId
  const params: Params = {}
  for (const d of RISKS[risk].params) {
    const v = r.parametres[d.id as keyof Resultat['parametres']]
    if (v != null) params[d.id] = Math.min(d.max, Math.max(d.min, Math.round(v / d.step) * d.step))
  }
  return { risk, params }
}

// ---------------------------------------------------------------------------
// Contrôle des chiffres et des citations
// ---------------------------------------------------------------------------

export interface Chiffre {
  brut: string
  ok: boolean
}

const RE_NOMBRE = /(?<![\wÀ-ÿ])[-−]?\d{1,3}(?:[\s  ]\d{3})+(?:[.,]\d+)?(?![\d])|(?<![\wÀ-ÿ])[-−]?\d+(?:[.,]\d+)?(?![\d])/g

const valeur = (s: string) => Number(s.replace(/[\s  ]/g, '').replace('−', '-').replace(',', '.'))
const decimales = (s: string) => (s.match(/[.,](\d+)$/)?.[1].length ?? 0)

/** Nombres d'un texte, citations [S3] et semaines S12 exclues. */
export function nombresDe(t: string): string[] {
  return (t.replace(/\[S\d+\]/g, ' ').match(RE_NOMBRE) ?? []).map((x) => x.trim())
}

/** Nombres d'un texte avec leur nature : pourcentage ou non. */
function extraire(t: string): { brut: string; pct: boolean }[] {
  const s = t.replace(/\[S\d+\]/g, ' ')
  return [...s.matchAll(RE_NOMBRE)].map((m) => ({ brut: m[0].trim(), pct: /^\s*%/.test(s.slice(m.index! + m[0].length)) }))
}

/**
 * Vérifie chaque chiffre écrit par le modèle contre les sources, l'alerte et les valeurs du moteur.
 * Un pourcentage doit être retrouvé comme pourcentage (40 % ne valide pas « 40 M€ »).
 */
export function controler(textes: string[], references: string[], moteur: number[]): Chiffre[] {
  const refs = references.flatMap(extraire)
  const connus = [...refs.map((x) => valeur(x.brut)), ...moteur].filter(Number.isFinite)
  const connusPct = refs.filter((x) => x.pct).map((x) => valeur(x.brut)).filter(Number.isFinite)
  const vus = new Set<string>()
  const out: Chiffre[] = []
  for (const t of textes) {
    for (const { brut, pct } of extraire(t)) {
      const cle = `${brut}${pct ? '%' : ''}`
      if (vus.has(cle)) continue
      vus.add(cle)
      const v = Math.abs(valeur(brut))
      if (!Number.isFinite(v)) continue
      if (Number.isInteger(v) && v <= 10 && !pct) continue // petits dénombrements (2 ports, 3 semaines…)
      const tol = Math.max(0.5 * 10 ** -decimales(brut), v * 0.005)
      out.push({ brut, ok: (pct ? [...connusPct, ...moteur] : connus).some((c) => Math.abs(Math.abs(c) - v) <= tol) })
    }
  }
  return out
}

/** Citations [S#] du texte qui ne renvoient à aucune source fournie. */
export const citationsInvalides = (t: string, n: number) => [...t.matchAll(/\[S(\d+)\]/g)].map((m) => Number(m[1])).filter((k) => k < 1 || k > n)

// ---------------------------------------------------------------------------
// Propagation dans le réseau (code, pas le modèle)
// ---------------------------------------------------------------------------

export interface Propagation {
  flux: string[]
  pays: { nom: string; t: number }[]
  villes: number
  tonnes: number
}

/** Flux et destinations en aval des points touchés, sur le nouveau schéma. */
export function propager(points: string[]): Propagation {
  const flux = new Set<string>()
  const pays = new Set<string>()
  let inde = false
  const file: string[] = []
  for (const pt of points) {
    if (pt.startsWith('pays:')) {
      const nom = pt.slice(5)
      pays.add(nom)
      for (const f of GEOMS) if (f.pays?.includes(nom) || f.to === pt) flux.add(f.id)
      continue
    }
    if (pt.startsWith('ville:')) {
      inde = true
      for (const f of GEOMS) if (f.to === pt) flux.add(f.id)
      continue
    }
    file.push(pt)
  }
  const vus = new Set<string>()
  const departs = new Set(file)
  while (file.length) {
    const n = file.shift()!
    if (vus.has(n)) continue
    vus.add(n)
    for (const f of GEOMS) {
      // Point touché : la liaison qui y arrive est touchée elle aussi.
      if (f.to === n && departs.has(n)) flux.add(f.id)
      if (f.from !== n) continue
      // Point touché (port, détroit, terminal) : les vols qui en décollent directement ne sont pas concernés.
      if (f.mode === 'air' && departs.has(n)) continue
      // Port d'escale d'un feeder : les navires qui continuent vers les ports suivants ne sont pas bloqués.
      if (f.mode === 'mer' && n.startsWith('n:')) continue
      flux.add(f.id)
      if (f.pays) f.pays.forEach((x) => pays.add(x))
      if (f.region === 'inde') inde = true
      if (f.to.startsWith('pays:')) pays.add(f.to.slice(5))
      file.push(f.to)
    }
  }
  // Gateways touchées : les pays rattachés, y compris en distribution locale.
  for (const gw of ['jnb', 'bzv'] as const) {
    if (vus.has(gw)) for (const p of Object.values(SCHEMA_PAYS)) if (p.gateway === gw.toUpperCase()) pays.add(p.nom)
  }
  const kg = Object.fromEntries(B.afrique.pays.map((p) => [p.nom, p.kg_an / 1000]))
  const liste = [...pays].filter((n) => kg[n] != null).map((nom) => ({ nom, t: kg[nom] })).sort((a, b) => b.t - a.t)
  const tInde = inde ? B.inde.villes.reduce((s, v) => s + v.kg_an, 0) / 1000 : 0
  return { flux: [...flux], pays: liste, villes: inde ? B.inde.villes.length : 0, tonnes: liste.reduce((s, p) => s + p.t, 0) + tInde }
}

// ---------------------------------------------------------------------------
// Valeurs du moteur pour une proposition (servent aussi au contrôle des chiffres)
// ---------------------------------------------------------------------------

export function chiffrage(r: Resultat, l: Leviers) {
  const c = paramsChoc(r)
  if (!c || !valid(c.risk, c.params)) return null
  const imp = impact(c.risk, c.params, l)
  if (!imp) return null
  const best = meilleur(imp)
  const b = budget(l)
  return { ...c, imp, best, budget: b }
}

// ---------------------------------------------------------------------------
// Repli hors ligne : mots-clés + recherche, sans modèle
// ---------------------------------------------------------------------------

export function analyseLocale(mission: Mission | string, src: Source[]): Resultat {
  const m: Mission = typeof mission === 'string' ? { type: 'alerte', texte: mission } : mission
  const alerte = m.type === 'alerte' ? m.texte : ''
  const c = m.type === 'alerte' ? analyser(alerte) : null
  const risque: RisqueId =
    m.type === 'generation'
      ? (m.risque as RisqueId)
      : c?.type === 'risque'
        ? c.risk
        : ((src.find((s) => s.p.id.startsWith('risque:'))?.p.id.slice(7) as RisqueId) ?? 'hors_dossier')
  const p = c?.type === 'risque' ? c.params : {}
  const premier = src.find((s) => s.p.id === `risque:${risque}`)
  const reg = B.risques.find((x) => x.id === risque)
  const scenario =
    m.type === 'generation' && reg
      ? `Crise simulée, intensité ${INTENSITES.find((x) => x.id === m.intensite)!.label.toLowerCase()} : ${reg.titre.toLowerCase()} (flux ${reg.flux.toLowerCase()}). Amplitudes à fixer par l’équipe.`
      : alerte.trim().slice(0, 240)
  return {
    scenario,
    titre: premier ? premier.p.titre : 'Alerte à qualifier',
    risque,
    gravite: 3,
    confiance: c?.type === 'risque' ? 0.6 : 0.3,
    analyse: premier
      ? `Rattachement par mots-clés au risque ${risque} du registre (${B.risques.find((x) => x.id === risque)?.titre ?? ''}) [S${premier.n}]. Parade du dossier : ${B.risques.find((x) => x.id === risque)?.parade_dossier ?? 'n.c.'}. Analyse rédigée indisponible sans modèle de langue.`
      : 'Aucun risque du dossier ne correspond aux mots-clés de l’alerte. Analyse rédigée indisponible sans modèle de langue.',
    points_touches: POINTS_RISQUE[risque] ?? [],
    parametres: {
      debut: (p.debut as number) ?? null,
      duree: (p.duree as number) ?? null,
      retard: (p.retard as number) ?? null,
      hausse_mer: (p.hausse_mer as number) ?? null,
      hausse_fret: (p.hausse_fret as number) ?? null,
      baisse_euro: (p.baisse_euro as number) ?? null,
    },
    extraits: [],
    plan_recommande: null,
    justification_plan: '',
    questions: [],
    signaux: [],
    branches: BRANCHES_RISQUE[risque] ?? [],
    indicateurs: (INDICATEURS_RISQUE[risque] ?? []).map((id) => ({ id, pourquoi: '' })),
  }
}

/** Repli hors ligne : point du réseau directement touché par chaque risque (correspondance fixe). */
const POINTS_RISQUE: Partial<Record<RisqueId, string[]>> = { R1: ['durban'], R4: ['bhiwandi'], R6: ['heathrow'], R10: ['nhava-sheva'] }

/** Repli hors ligne : branches de l'arbre et indicateurs associés à chaque risque (correspondance fixe). */
const BRANCHES_RISQUE: Partial<Record<RisqueId, string[]>> = {
  R1: ['afrique.transit_times', 'afrique.mode_amont', 'geopolitique.mitigation'],
  R2: ['geopolitique.passages', 'geopolitique.mitigation', 'afrique.mode_amont'],
  R3: ['afrique.transit_times', 'leviers.politique_transport'],
  R4: ['inde.option_3pl', 'inde.wms_tms'],
  R6: ['londres.visa_mastercard', 'londres.brinks'],
  R7: ['leviers.negociation', 'chiffrage.gains_scenario', 'leviers.kpis'],
  R8: ['geopolitique.douane_sanctions', 'afrique.gateways'],
  R9: ['afrique.moyen_orient', 'afrique.gateways'],
  R10: ['geopolitique.chine_inde', 'inde.localisation'],
  R11: ['geopolitique.douane_sanctions', 'geopolitique.controles_export'],
  R12: ['geopolitique.passages', 'geopolitique.mitigation'],
}
const INDICATEURS_RISQUE: Partial<Record<RisqueId, string[]>> = {
  R1: ['part_mer_afrique', 'cout_kg_liaison'],
  R2: ['cout_kg_liaison', 'part_mer_afrique', 'part_mer_inde'],
  R7: ['cout_kg_liaison', 'gains_cumules'],
  R4: ['livraisons_delai_inde', 'exactitude_stock'],
}
