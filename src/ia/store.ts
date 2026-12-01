/**
 * État de la cellule de crise : mission (alerte collée ou crise générée depuis la matrice des risques),
 * étapes de l'analyse, résultat. Partagé avec la carte (points touchés et propagation) et la barre de commande.
 */
import { create } from 'zustand'
import type { Leviers } from '../engine'
import {
  analyseLocale,
  analysePartielle,
  appeler,
  chiffrage,
  controler,
  lire,
  messages,
  propager,
  requete,
  sources,
  statut,
  type Chiffre,
  type Cotation,
  type Intensite,
  type Mission,
  type Propagation,
  type Resultat,
  type Source,
} from './analyse'

export type Etape = 'vide' | 'recherche' | 'modele' | 'chiffrage' | 'controle' | 'fini' | 'erreur'

interface Crise {
  alerte: string
  mission: Mission | null
  etape: Etape
  sources: Source[]
  /** Analyse en cours de rédaction. */
  partiel: string
  /** Scénario de la crise en cours de rédaction. */
  scenario: string
  reflexion: number
  resultat: Resultat | null
  propagation: Propagation | null
  chiffres: Chiffre[]
  locale: boolean
  modele: string | null
  erreur: string | null
  debut: number
  duree: number
  /** Afficher les points touchés et la propagation sur la carte. */
  surCarte: boolean
  /** Risque sélectionné dans la matrice. */
  choisi: string
  setChoisi: (id: string) => void
  /** Incrémenté pour demander à la matrice de se mettre en avant (défilement + surbrillance). */
  appel: number
  appelerMatrice: (id: string) => void
  setAlerte: (t: string) => void
  /** Analyse l'alerte saisie. */
  lancer: (l: Leviers) => Promise<void>
  /** Imagine puis analyse une crise pour un risque du registre. */
  generer: (risque: string, intensite: Intensite, l: Leviers) => Promise<void>
  /** Envoie à la cellule de crise un choc dont l'équipe a saisi les paramètres. */
  envoyer: (risque: string, params: Record<string, number>, l: Leviers) => Promise<void>
  annuler: () => void
  effacer: () => void
  setSurCarte: (v: boolean) => void
  /** Cotations recotées par l'équipe dans la matrice (le dossier n'est pas modifié). */
  cotations: Record<string, Cotation>
  recoter: (id: string, c: Cotation | null) => void
  retablirCotations: () => void
}

// Cotations gardées dans ce navigateur ; stockage indisponible = ignoré.
const CLE_COTATIONS = 'technopuce.cotations.v1'
const lireCotations = (): Record<string, Cotation> => {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_COTATIONS) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
const ecrireCotations = (c: Record<string, Cotation>) => {
  try {
    localStorage.setItem(CLE_COTATIONS, JSON.stringify(c))
  } catch {
    /* stockage indisponible */
  }
}

let abort: AbortController | null = null
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

const vide = {
  mission: null,
  etape: 'vide' as Etape,
  sources: [],
  partiel: '',
  scenario: '',
  reflexion: 0,
  resultat: null,
  propagation: null,
  chiffres: [],
  locale: false,
  modele: null,
  erreur: null,
  debut: 0,
  duree: 0,
}

export const useCrise = create<Crise>((set, get) => {
  async function executer(mission: Mission, l: Leviers) {
    abort?.abort()
    abort = new AbortController()
    const signal = abort.signal
    const t0 = performance.now()
    set({ ...vide, mission, etape: 'recherche', debut: t0, surCarte: false })
    try {
      const src = sources(requete(mission), l)
      const [st] = await Promise.all([statut(), pause(450)])
      if (signal.aborted) return
      set({ sources: src, etape: 'modele', modele: st.actif ? st.modele : null })

      let res: Resultat
      let locale = false
      if (st.actif) {
        const f = await appeler(
          messages(mission, src),
          (x) => {
            if (!signal.aborted) set({ partiel: analysePartielle(x.texte), scenario: scenarioPartiel(x.texte), reflexion: x.reflexion, modele: x.modele ?? st.modele })
          },
          signal,
        )
        res = lire(f.texte)
      } else {
        await pause(350)
        res = analyseLocale(mission, src)
        locale = true
      }
      if (signal.aborted) return
      if (mission.type === 'generation') res = { ...res, risque: mission.risque as Resultat['risque'] }
      // Paramètres saisis par l'équipe : ils priment sur ce que le modèle a écrit.
      if (mission.type === 'generation' && mission.imposes) res = { ...res, parametres: { ...res.parametres, ...mission.imposes } }

      set({ resultat: res, locale, partiel: res.analyse, scenario: res.scenario, etape: 'chiffrage', propagation: propager(res.points_touches) })
      await pause(300)
      const c = chiffrage(res, l)
      const moteur = [
        ...(c ? c.imp.plans.flatMap((p) => (p.cout != null ? [p.cout, c.budget.total + p.cout] : [])) : []),
        ...(get().propagation?.pays.map((p) => p.t) ?? []),
        get().propagation?.tonnes ?? 0,
      ]
      set({ etape: 'controle' })
      await pause(300)
      // Le scénario (alerte ou crise imaginée) sert de référence : l'analyse peut en reprendre les chiffres.
      const textes = [res.titre, res.analyse, res.justification_plan, ...res.questions, ...res.signaux, ...res.indicateurs.map((i) => i.pourquoi)]
      const refs = [mission.type === 'alerte' ? mission.texte : '', res.scenario, ...src.map((s) => s.p.texte)]
      const chiffres = controler(textes, refs, moteur)
      if (signal.aborted) return
      set({ chiffres, etape: 'fini', duree: performance.now() - t0, surCarte: res.points_touches.length > 0 })
    } catch (e) {
      if (signal.aborted) return
      // Repli : l'analyse locale reste disponible si le modèle échoue.
      const src = get().sources.length ? get().sources : sources(requete(mission), l)
      let res = analyseLocale(mission, src)
      if (mission.type === 'generation') res = { ...res, risque: mission.risque as Resultat['risque'], ...(mission.imposes ? { parametres: { ...res.parametres, ...mission.imposes } } : {}) }
      set({
        sources: src,
        resultat: res,
        partiel: res.analyse,
        scenario: res.scenario,
        locale: true,
        propagation: propager(res.points_touches),
        etape: 'fini',
        erreur: (e as Error).message,
        duree: performance.now() - t0,
      })
    }
  }

  return {
    alerte: '',
    ...vide,
    surCarte: false,
    choisi: 'R1',
    setChoisi: (choisi) => set({ choisi }),
    appel: 0,
    appelerMatrice: (choisi) => set((s) => ({ choisi, appel: s.appel + 1 })),
    setAlerte: (alerte) => set({ alerte }),
    setSurCarte: (surCarte) => set({ surCarte }),
    effacer: () => (abort?.abort(), set({ ...vide, alerte: '', surCarte: false })),
    annuler: () => {
      abort?.abort()
      set({ etape: get().resultat ? 'fini' : 'vide' })
    },
    lancer: async (l) => {
      const texte = get().alerte.trim()
      if (texte.length >= 12) await executer({ type: 'alerte', texte }, l)
    },
    generer: (risque, intensite, l) => executer({ type: 'generation', risque, intensite, cotation: get().cotations[risque] }, l),
    envoyer: (risque, imposes, l) => executer({ type: 'generation', risque, intensite: 'forte', cotation: get().cotations[risque], imposes }, l),
    cotations: lireCotations(),
    recoter: (id, c) => {
      const cotations = { ...get().cotations }
      if (c) cotations[id] = c
      else delete cotations[id]
      ecrireCotations(cotations)
      set({ cotations })
    },
    retablirCotations: () => (ecrireCotations({}), set({ cotations: {} })),
  }
})

/** Scénario en cours de rédaction (crise imaginée par le modèle), extrait du JSON partiel. */
export function scenarioPartiel(json: string): string {
  const m = json.match(/"scenario"\s*:\s*"((?:[^"\\]|\\.)*)/)
  if (!m) return ''
  try {
    return JSON.parse(`"${m[1].replace(/\\$/, '')}"`)
  } catch {
    return m[1]
  }
}
