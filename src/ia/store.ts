/**
 * État de la cellule de crise : alerte, étapes de l'analyse, résultat. Partagé avec la carte
 * (points touchés et propagation) et la barre de commande.
 */
import { create } from 'zustand'
import type { Leviers } from '../engine'
import { analyseLocale, analysePartielle, appeler, chiffrage, controler, lire, messages, propager, sources, statut, type Chiffre, type Propagation, type Resultat, type Source } from './analyse'

export type Etape = 'vide' | 'recherche' | 'modele' | 'chiffrage' | 'controle' | 'fini' | 'erreur'

interface Crise {
  alerte: string
  etape: Etape
  sources: Source[]
  /** Texte de l'analyse en cours de rédaction. */
  partiel: string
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
  setAlerte: (t: string) => void
  lancer: (l: Leviers) => Promise<void>
  annuler: () => void
  effacer: () => void
  setSurCarte: (v: boolean) => void
}

let abort: AbortController | null = null
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

const vide = {
  etape: 'vide' as Etape,
  sources: [],
  partiel: '',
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

export const useCrise = create<Crise>((set, get) => ({
  alerte: '',
  ...vide,
  surCarte: false,
  setAlerte: (alerte) => set({ alerte }),
  setSurCarte: (surCarte) => set({ surCarte }),
  effacer: () => (abort?.abort(), set({ ...vide, alerte: '', surCarte: false })),
  annuler: () => {
    abort?.abort()
    set({ etape: get().resultat ? 'fini' : 'vide' })
  },
  lancer: async (l) => {
    const alerte = get().alerte.trim()
    if (alerte.length < 12) return
    abort?.abort()
    abort = new AbortController()
    const signal = abort.signal
    const t0 = performance.now()
    set({ ...vide, etape: 'recherche', debut: t0, surCarte: false })
    try {
      const src = sources(alerte, l)
      const [st] = await Promise.all([statut(), pause(450)])
      if (signal.aborted) return
      set({ sources: src, etape: 'modele', modele: st.actif ? st.modele : null })

      let res: Resultat
      let locale = false
      if (st.actif) {
        const f = await appeler(
          messages(alerte, src),
          (x) => {
            if (!signal.aborted) set({ partiel: analysePartielle(x.texte), reflexion: x.reflexion, modele: x.modele ?? st.modele })
          },
          signal,
        )
        res = lire(f.texte)
      } else {
        await pause(350)
        res = analyseLocale(alerte, src)
        locale = true
      }
      if (signal.aborted) return

      set({ resultat: res, locale, partiel: res.analyse, etape: 'chiffrage', propagation: propager(res.points_touches) })
      await pause(300)
      const c = chiffrage(res, l)
      const moteur = [
        ...(c ? c.imp.plans.flatMap((p) => (p.cout != null ? [p.cout, c.budget.total + p.cout] : [])) : []),
        ...(get().propagation?.pays.map((p) => p.t) ?? []),
        get().propagation?.tonnes ?? 0,
      ]
      set({ etape: 'controle' })
      await pause(300)
      const textes = [res.titre, res.analyse, res.justification_plan, ...res.questions, ...res.signaux, ...res.indicateurs.map((i) => i.pourquoi)]
      const chiffres = controler(textes, [alerte, ...src.map((s) => s.p.texte)], moteur)
      if (signal.aborted) return
      set({ chiffres, etape: 'fini', duree: performance.now() - t0, surCarte: res.points_touches.length > 0 })
    } catch (e) {
      if (signal.aborted) return
      // Repli : l'analyse locale reste disponible si le modèle échoue.
      const src = get().sources.length ? get().sources : sources(alerte, l)
      const res = analyseLocale(alerte, src)
      set({
        sources: src,
        resultat: res,
        partiel: res.analyse,
        locale: true,
        propagation: propager(res.points_touches),
        etape: 'fini',
        erreur: (e as Error).message,
        duree: performance.now() - t0,
      })
    }
  },
}))
