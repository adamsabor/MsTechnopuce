/**
 * Prévision des 12 prochains mois : le modèle de langue part des fréquences calculées sur l'historique
 * sourcé (probabilité de base), puis les ajuste avec la saisonnalité, le change BCE et le dossier.
 * Toute probabilité qui s'écarte de la base est justifiée et sourcée ; les chiffres sont contrôlés.
 */
import { create } from 'zustand'
import type { Leviers } from '../engine'
import { appeler, controler, statut } from '../ia/analyse'
import { corpus, type Passage } from '../ia/corpus'
import { int, num, pct } from '../format'
import {
  CHANGE,
  EVENEMENTS_SOURCES,
  GROUPES,
  SAISONS,
  douzeMois,
  groupeDe,
  lireImport,
  statChange,
  statistiques,
  type Evenement,
  type StatGroupe,
} from './donnees'

export interface PrevisionGroupe {
  groupe: string
  probabilite: number
  /** Niveau de vigilance mois par mois (0 calme → 3 critique) sur les 12 prochains mois. */
  profil: number[]
  intensite: 'moderee' | 'forte' | 'extreme'
  mois_critiques: string[]
  justification: string
  signaux: string[]
}

export interface Prevision {
  synthese: string
  previsions: PrevisionGroupe[]
}

const SCHEMA_PREVISION = {
  type: 'object',
  additionalProperties: false,
  required: ['synthese', 'previsions'],
  properties: {
    synthese: { type: 'string', description: '2 ou 3 phrases simples, sans jargon, citations [H#] et [S#].' },
    previsions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['groupe', 'probabilite', 'profil', 'intensite', 'mois_critiques', 'justification', 'signaux'],
        properties: {
          groupe: { type: 'string' },
          probabilite: { type: 'number', description: '0 à 1, au moins un événement sur les 12 prochains mois.' },
          profil: { type: 'array', items: { type: 'integer' }, description: '12 niveaux de 0 à 3, un par mois listé.' },
          intensite: { type: 'string', enum: ['moderee', 'forte', 'extreme'] },
          mois_critiques: { type: 'array', items: { type: 'string' } },
          justification: { type: 'string' },
          signaux: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
} as const

// ---------------------------------------------------------------------------
// Contexte envoyé au modèle
// ---------------------------------------------------------------------------

export function contexte(evs: Evenement[], l: Leviers) {
  const mois = douzeMois()
  const st = statistiques(evs)
  const hist = evs
    .map(
      (e) =>
        `[${e.id}] ${e.debut}${e.fin ? ` → ${e.fin}` : ' → fin non vérifiée'} · groupe ${groupeDe(e)} · ${e.lieu} · ${e.titre}${e.duree != null ? ` · ${e.duree} j` : ''}${e.retard != null ? ` · attente ${e.retard} j` : ''}${e.hausseFret != null ? ` · fret +${e.hausseFret} %` : ''} · ${e.mesure} (${e.importe ? 'import de l’équipe' : e.source})`,
    )
    .join('\n')
  const stats = st.groupes
    .map(
      (g) =>
        `${g.id} (${GROUPES.find((x) => x.id === g.id)!.titre}) : ${g.n} événement${g.n > 1 ? 's' : ''} en ${num(g.annees, 1)} ans, ${num(g.frequence, 2)} par an, probabilité de base sur 12 mois ${pct(g.p12)}${g.dureeMediane != null ? `, durée médiane ${num(g.dureeMediane, 0)} j, max ${int(g.dureeMax!)} j` : ''}${g.retardMax != null ? `, attente max ${int(g.retardMax)} j` : ''}${g.dernier ? `, dernier : ${g.dernier.debut}` : ''}`,
    )
    .join('\n')
  const nac = SAISONS.filter((s) => s.type === 'nouvel_an_chinois' && mois.includes(s.debut.slice(0, 7))).map((s) => `${s.titre} : ${s.debut}`)
  const saisons = [...nac, ...SAISONS.filter((s) => s.type === 'saison').map((s) => `${s.titre} (${s.lieu}) : mois ${s.debut} à ${s.fin} — ${s.effet} (${s.source})`)].join('\n')
  const change = (['inr', 'zar', 'cny', 'usd'] as const)
    .map((d) => {
      const c = statChange(d)
      return `EUR/${d.toUpperCase()} : ${num(c.dernier.eur[d], 2)} en ${c.dernier.mois} ; baisse de l'euro sur 3 mois : médiane ${num(c.baisses3m.p50, 1)} %, 9 fois sur 10 sous ${num(c.baisses3m.p90, 1)} %, pire ${num(c.baisses3m.max, 1)} % (fin ${c.baisses3m.mois}) ; ${c.baissesFortes} fenêtres sur ${c.fenetres} avec une baisse d'au moins 5 % ; volatilité mensuelle ${num(c.volatilite, 1)} %`
    })
    .join('\n')
  const ps = corpus(l)
  const dossier: Passage[] = ['etat', 'risque:R1', 'risque:R2', 'risque:R7', 'risque:R10', 'risque:R12', 'risque:R9', 'parametres', 'afrique:mer']
    .map((id) => ps.find((p) => p.id === id))
    .filter((p): p is Passage => !!p)
  return { mois, st, hist, stats, saisons, change, dossier }
}

const SYSTEME = `Tu es l'analyste prospectif de la supply chain de Technopuce (cartes à puce produites à Shanghai, livrées en Afrique par Durban et Pointe-Noire, en Inde par Nhava Sheva). Tu prévois les perturbations des 12 prochains mois.

Règles :
- Français, ton factuel, sans emoji. Tu écris pour un directeur logistique, pas pour un statisticien : phrases courtes et simples, sans jargon (ni « base », ni « Poisson », ni « fréquence »). Dis ce qui s'est passé, ce qui change cette année et pourquoi.
- synthese : 2 ou 3 phrases qui disent quels risques surveiller en priorité et quand.
- justification : 1 ou 2 phrases simples, par exemple « Durban a connu 5 crises depuis 2021 et le terminal est de nouveau congestionné en novembre 2026 [H09][S2] : nous relevons le risque. »
- Pour chaque groupe, pars de la probabilité de base calculée sur l'historique. Tu peux l'ajuster avec la saisonnalité, le change et le dossier, mais justifie tout écart de plus de 15 points.
- Appuie chaque affirmation sur l'historique [H01]… ou sur les extraits du dossier [S1]… N'invente aucun événement passé ni aucune source.
- N'écris aucun chiffre absent du contexte, sauf les probabilités que tu prévois.
- profil : exactement 12 entiers de 0 (calme) à 3 (critique), un par mois dans l'ordre donné. mois_critiques : 0 à 3 mois au format AAAA-MM, pris dans la liste.
- intensite : moderee, forte ou extreme, selon les précédents.
- signaux : 2 signaux précurseurs concrets à surveiller.
- Réponds uniquement par l'objet JSON demandé.`

export function messagesPrevision(evs: Evenement[], l: Leviers) {
  const c = contexte(evs, l)
  const user = `MOIS À PRÉVOIR (dans l'ordre) : ${c.mois.join(', ')}

GROUPES À PRÉVOIR : ${GROUPES.map((g) => `${g.id} = ${g.titre}`).join(' ; ')}

HISTORIQUE SOURCÉ (événements réels)
${c.hist}

STATISTIQUES CALCULÉES SUR L'HISTORIQUE (période ${c.st.periode.debut} → aujourd'hui)
${c.stats}

SAISONNALITÉ
${c.saisons}

CHANGE (BCE, moyennes mensuelles)
${c.change}

EXTRAITS DU DOSSIER
${c.dossier.map((p, i) => `[S${i + 1}] ${p.titre}\n${p.texte}`).join('\n\n')}

FORMAT : objet JSON { synthese, previsions: [{ groupe, probabilite, profil, intensite, mois_critiques, justification, signaux }] } avec un élément par groupe.`
  return {
    msgs: [
      { role: 'system' as const, content: SYSTEME },
      { role: 'user' as const, content: user },
    ],
    references: [user],
    dossier: c.dossier,
    stats: c.st,
  }
}

// ---------------------------------------------------------------------------
// Lecture, repli hors ligne
// ---------------------------------------------------------------------------

const INTENSITES = ['moderee', 'forte', 'extreme'] as const

export function lirePrevision(brut: string, stats: StatGroupe[]): Prevision {
  const t = brut.replace(/^```(?:json)?/m, '').replace(/```\s*$/m, '')
  const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1))
  const mois = douzeMois()
  const liste: PrevisionGroupe[] = GROUPES.map((g) => {
    const x = (Array.isArray(j.previsions) ? j.previsions : []).find((p: { groupe?: string }) => p?.groupe === g.id)
    const base = stats.find((s) => s.id === g.id)!.p12
    const pr = typeof x?.probabilite === 'number' ? (x.probabilite > 1 ? x.probabilite / 100 : x.probabilite) : base
    const profil = Array.from({ length: 12 }, (_, k) => {
      const v = Array.isArray(x?.profil) ? Number(x.profil[k]) : NaN
      return Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : Math.round(base * 3)
    })
    return {
      groupe: g.id,
      probabilite: Math.max(0, Math.min(1, pr)),
      profil,
      intensite: INTENSITES.includes(x?.intensite) ? x.intensite : 'moderee',
      mois_critiques: (Array.isArray(x?.mois_critiques) ? x.mois_critiques : []).filter((m: unknown) => typeof m === 'string' && mois.includes(m)).slice(0, 3),
      justification: typeof x?.justification === 'string' ? x.justification.slice(0, 900) : '',
      signaux: (Array.isArray(x?.signaux) ? x.signaux : []).filter((s: unknown) => typeof s === 'string').slice(0, 3),
    }
  })
  return { synthese: typeof j.synthese === 'string' ? j.synthese.slice(0, 1500) : '', previsions: liste }
}

/** Sans modèle : probabilités de base et saisonnalité connue, sans texte rédigé. */
export function previsionLocale(stats: StatGroupe[]): Prevision {
  const mois = douzeMois()
  const nac = SAISONS.filter((s) => s.type === 'nouvel_an_chinois').map((s) => s.debut.slice(0, 7))
  const cyclone = (m: string) => ['11', '12', '01', '02', '03', '04'].includes(m.slice(5))
  return {
    synthese: 'Prévision de base : probabilités calculées sur l’historique sourcé, saisonnalité connue (nouvel an chinois, saison cyclonique). Analyse rédigée indisponible sans modèle de langue.',
    previsions: GROUPES.map((g) => {
      const s = stats.find((x) => x.id === g.id)!
      const b = Math.round(s.p12 * 2)
      return {
        groupe: g.id,
        probabilite: s.p12,
        profil: mois.map((m) => Math.min(3, b + (g.id === 'PROD' && nac.includes(m) ? 1 : 0) + (g.id === 'R1' && cyclone(m) && b > 0 ? 1 : 0))),
        intensite: 'moderee',
        mois_critiques: g.id === 'PROD' ? mois.filter((m) => nac.includes(m)) : [],
        justification: '',
        signaux: [],
      }
    }),
  }
}

// ---------------------------------------------------------------------------
// État
// ---------------------------------------------------------------------------

type Etape = 'vide' | 'calcul' | 'modele' | 'controle' | 'fini'

interface EtatPrevision {
  etape: Etape
  resultat: Prevision | null
  partiel: string
  dossier: Passage[]
  locale: boolean
  modele: string | null
  erreur: string | null
  chiffres: { brut: string; ok: boolean }[]
  duree: number
  imports: Evenement[]
  setImports: (e: Evenement[]) => void
  prevoir: (l: Leviers) => Promise<void>
}

let abort: AbortController | null = null
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const evenements = (imports: Evenement[]) => [...EVENEMENTS_SOURCES, ...imports].sort((a, b) => a.debut.localeCompare(b.debut))

export const usePrevision = create<EtatPrevision>((set, get) => ({
  etape: 'vide',
  resultat: null,
  partiel: '',
  dossier: [],
  locale: false,
  modele: null,
  erreur: null,
  chiffres: [],
  duree: 0,
  imports: lireImport(),
  setImports: (imports) => set({ imports }),
  prevoir: async (l) => {
    abort?.abort()
    abort = new AbortController()
    const signal = abort.signal
    const t0 = performance.now()
    const evs = evenements(get().imports)
    const { msgs, references, dossier, stats } = messagesPrevision(evs, l)
    set({ etape: 'calcul', resultat: null, partiel: '', dossier, locale: false, erreur: null, chiffres: [] })
    const [st] = await Promise.all([statut(), pause(500)])
    if (signal.aborted) return
    set({ etape: 'modele', modele: st.actif ? st.modele : null })
    let res: Prevision
    let locale = false
    let erreur: string | null = null
    try {
      if (!st.actif) throw new Error('hors ligne')
      const f = await appeler(
        msgs,
        (x) => {
          const m = x.texte.match(/"synthese"\s*:\s*"((?:[^"\\]|\\.)*)/)
          if (m && !signal.aborted) set({ partiel: m[1].replace(/\\n/g, ' ').replace(/\\"/g, '"'), modele: x.modele ?? st.modele })
        },
        signal,
        SCHEMA_PREVISION,
      )
      res = lirePrevision(f.texte, stats.groupes)
    } catch (e) {
      if (signal.aborted) return
      res = previsionLocale(stats.groupes)
      locale = true
      erreur = (e as Error).message === 'hors ligne' ? null : (e as Error).message
    }
    set({ etape: 'controle', resultat: res, partiel: res.synthese, locale, erreur })
    await pause(300)
    const textes = [res.synthese, ...res.previsions.flatMap((p) => [p.justification, ...p.signaux])]
    // Les probabilités prévues par le modèle sont ses sorties : elles peuvent apparaître dans son texte.
    const prevues = [...res.previsions.map((p) => Math.round(p.probabilite * 100)), ...stats.groupes.map((g) => Math.round(g.p12 * 100))]
    const chiffres = locale ? [] : controler(textes, [...references, CHANGE.map((m) => m.mois).join(' ')], prevues)
    if (signal.aborted) return
    set({ chiffres, etape: 'fini', duree: performance.now() - t0 })
  },
}))
