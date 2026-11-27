import { create } from 'zustand'
import { LEVIERS_V9, type Leviers, type ScenarioId } from './engine'
import { emptyParams, type Params, type RiskId } from './disruption'

export type Tab = 'ensemble' | 'carte' | 'disruption' | 'comparer'
export const TABS: { id: Tab; label: string }[] = [
  { id: 'ensemble', label: "Vue d'ensemble" },
  { id: 'carte', label: 'Carte et leviers' },
  { id: 'disruption', label: 'Disruption' },
]
const ALL_TABS: Tab[] = ['ensemble', 'carte', 'disruption', 'comparer']

export type LevierId = keyof Leviers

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
  setTab: (t: Tab) => void
  setLevier: (id: LevierId, v: number) => void
  setLeviers: (l: Leviers) => void
  setFocus: (id: LevierId) => void
  setScenario: (s: ScenarioId) => void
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
const lire = (): Saved[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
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
  setTab: (tab) => {
    window.history.replaceState(null, '', `#/${tab}`)
    set({ tab })
  },
  setLevier: (id, v) => set((s) => ({ leviers: { ...s.leviers, [id]: v }, focus: id })),
  setLeviers: (leviers) => set({ leviers: { ...leviers } }),
  setFocus: (focus) => set({ focus }),
  setScenario: (scenario) => set({ scenario }),
  reset: () => set({ leviers: { ...LEVIERS_V9 } }),
  setRisk: (r) => set((s) => (s.choc.risk === r ? {} : { choc: chocVide(r) })),
  setParam: (id, v) =>
    set((s) => ({ choc: { ...s.choc, params: { ...s.choc.params, [id]: v }, lus: s.choc.lus.filter((x) => x !== id), valide: false, plan: null } })),
  remplirChoc: (risk, p) => set(() => ({ choc: { ...chocVide(risk), params: { ...emptyParams(risk), ...p }, lus: Object.keys(p) } })),
  valider: () => set((s) => ({ choc: { ...s.choc, valide: true } })),
  setPlan: (plan) => set((s) => ({ choc: { ...s.choc, plan } })),
  enregistrer: (nom) => {
    const s = get()
    const egal = (l: Leviers) => (Object.keys(LEVIERS_V9) as LevierId[]).every((k) => Math.abs(l[k] - s.leviers[k]) < 1e-9)
    // Rien à enregistrer : réglage V9 ou déjà enregistré.
    if (egal(LEVIERS_V9) || s.saved.some((x) => egal(x.leviers))) return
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
  setPresentation: (presentation) => set({ presentation }),
}))

export const isBaseline = (l: Leviers) =>
  (Object.keys(LEVIERS_V9) as LevierId[]).every((k) => Math.abs(l[k] - LEVIERS_V9[k]) < 1e-9)
