import { create } from 'zustand'
import { LEVIERS_V9, LEVIER_IDS, PRESETS, memesLeviers, type LevierId, type Leviers, type ScenarioId } from './engine'
import { emptyParams, type Params, type RiskId } from './disruption'
import type { PourquoiId } from './provenance'

export type Tab = 'ensemble' | 'carte' | 'disruption' | 'historique' | 'comparer'
export const TABS: { id: Tab; label: string }[] = [
  { id: 'ensemble', label: "Vue d'ensemble" },
  { id: 'carte', label: 'Scénarios et carte' },
  { id: 'disruption', label: 'Disruption' },
  { id: 'historique', label: 'Historique' },
]
const ALL_TABS: Tab[] = ['ensemble', 'carte', 'disruption', 'historique', 'comparer']

export type { LevierId }

export interface Saved {
  id: string
  nom: string
  leviers: Leviers
}

interface Choc {
  risk: RiskId
  params: Params
  /** Identifiants des paramètres lus par la barre de commande (toujours à valider). */
  lus: string[]
  valide: boolean
  plan: string | null
}

interface State {
  tab: Tab
  leviers: Leviers
  /** Dernier levier manipulé : pilote la courbe affichée. */
  focus: LevierId
  scenario: ScenarioId
  choc: Choc
  saved: Saved[]
  palette: boolean
  presentation: boolean
  /** Chiffre dont on affiche le calcul (panneau « D'où vient ce chiffre ? »). */
  pourquoi: PourquoiId | null
  /** Réglage expliqué (par défaut : les leviers courants). */
  pourquoiL: Leviers | null
  setPourquoi: (id: PourquoiId | null, l?: Leviers) => void
  setTab: (t: Tab) => void
  setLevier: (id: LevierId, v: number) => void
  setLeviers: (l: Leviers) => void
  setFocus: (id: LevierId) => void
  /** Charge un scénario : ses leviers remplacent les leviers courants. */
  setScenario: (s: ScenarioId) => void
  /** Revient aux valeurs du scénario de départ. */
  retablir: () => void
  reset: () => void
  setRisk: (r: RiskId) => void
  setParam: (id: string, v: number | null) => void
  remplirChoc: (r: RiskId, p: Params) => void
  valider: () => void
  setPlan: (id: string) => void
  enregistrer: (nom?: string) => void
  supprimer: (id: string) => void
  renommer: (id: string, nom: string) => void
  setPalette: (v: boolean) => void
  setPresentation: (v: boolean) => void
  /** Diapo courante de la soutenance (gardée quand on sort pour une démonstration). */
  diapo: number
  setDiapo: (i: number) => void
  /** Sortie de la soutenance vers un écran du simulateur : affiche « Retour à la soutenance ». */
  retour: boolean
  /** Quitte la soutenance pour montrer un écran du simulateur, en gardant la diapo. */
  demontrer: (t: Tab) => void
}

const tabFromHash = (): Tab => {
  const h = window.location.hash.replace('#/', '')
  if (h === 'leviers') {
    // ancien onglet, fusionné dans la carte
    window.history.replaceState(null, '', '#/carte')
    return 'carte'
  }
  return ALL_TABS.includes(h as Tab) ? (h as Tab) : 'ensemble'
}

// Réglages enregistrés : stockés dans le navigateur. Le stockage peut être indisponible : on ignore alors.
const KEY = 'technopuce.reglages.v1'
/** Complète un réglage enregistré avant l'arrivée des scénarios (leviers manquants = central). */
const migrer = (l: Partial<Leviers>): Leviers => {
  const base: ScenarioId = l.base && l.base in PRESETS ? l.base : 'central'
  const out = { ...PRESETS[base], base }
  for (const k of LEVIER_IDS) if (typeof l[k] === 'number') out[k] = l[k] as number
  return out
}
const lire = (): Saved[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => x && x.leviers).map((x) => ({ ...x, leviers: migrer(x.leviers) })) : []
  } catch {
    return []
  }
}
const ecrire = (s: Saved[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* stockage indisponible */
  }
}

const chocVide = (risk: RiskId): Choc => ({ risk, params: emptyParams(risk), lus: [], valide: false, plan: null })

export const useSim = create<State>((set, get) => ({
  tab: tabFromHash(),
  leviers: { ...LEVIERS_V9 },
  focus: 'merAfrique',
  scenario: 'central',
  choc: chocVide('R1'),
  saved: lire(),
  palette: false,
  presentation: false,
  pourquoi: null,
  pourquoiL: null,
  setPourquoi: (pourquoi, l) => set({ pourquoi, pourquoiL: l ?? null }),
  setTab: (tab) => {
    window.history.replaceState(null, '', `#/${tab}`)
    set({ tab })
  },
  setLevier: (id, v) => set((s) => ({ leviers: { ...s.leviers, [id]: v }, focus: id })),
  setLeviers: (leviers) => set({ leviers: { ...leviers }, scenario: leviers.base }),
  setFocus: (focus) => set({ focus }),
  setScenario: (scenario) => set({ scenario, leviers: { ...PRESETS[scenario] } }),
  retablir: () => set((s) => ({ leviers: { ...PRESETS[s.leviers.base] } })),
  reset: () => set({ scenario: 'central', leviers: { ...LEVIERS_V9 } }),
  setRisk: (r) => set((s) => (s.choc.risk === r ? {} : { choc: chocVide(r) })),
  setParam: (id, v) =>
    set((s) => ({ choc: { ...s.choc, params: { ...s.choc.params, [id]: v }, lus: s.choc.lus.filter((x) => x !== id), valide: false, plan: null } })),
  remplirChoc: (risk, p) => set(() => ({ choc: { ...chocVide(risk), params: { ...emptyParams(risk), ...p }, lus: Object.keys(p) } })),
  valider: () => set((s) => ({ choc: { ...s.choc, valide: true } })),
  setPlan: (plan) => set((s) => ({ choc: { ...s.choc, plan } })),
  enregistrer: (nom) => {
    const s = get()
    const egal = (l: Leviers) => memesLeviers(l, s.leviers)
    // Rien à enregistrer : scénario tel quel ou réglage déjà enregistré.
    if (Object.values(PRESETS).some(egal) || s.saved.some((x) => egal(x.leviers))) return
    const n = s.saved.length + 1
    const saved = [...s.saved, { id: String(Date.now()), nom: nom ?? `Réglage ${n}`, leviers: { ...s.leviers } }].slice(-4)
    ecrire(saved)
    set({ saved })
  },
  supprimer: (id) => {
    const saved = get().saved.filter((x) => x.id !== id)
    ecrire(saved)
    set({ saved })
  },
  renommer: (id, nom) => {
    const saved = get().saved.map((x) => (x.id === id ? { ...x, nom } : x))
    ecrire(saved)
    set({ saved })
  },
  setPalette: (palette) => set({ palette }),
  setPresentation: (presentation) => set(presentation ? { presentation, retour: false } : { presentation }),
  diapo: 0,
  setDiapo: (diapo) => set({ diapo }),
  retour: false,
  demontrer: (tab) => {
    window.history.replaceState(null, '', `#/${tab}`)
    set({ tab, presentation: false, retour: true, pourquoi: null })
  },
}))

export const isBaseline = (l: Leviers) => memesLeviers(l, LEVIERS_V9)
