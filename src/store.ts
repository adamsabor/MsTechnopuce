import { create } from 'zustand'
import { LEVIERS_V9, type Leviers, type ScenarioId } from './engine'

export type Tab = 'ensemble' | 'carte' | 'leviers' | 'disruption'
export const TABS: { id: Tab; label: string }[] = [
  { id: 'ensemble', label: "Vue d'ensemble" },
  { id: 'carte', label: 'Carte' },
  { id: 'leviers', label: 'Leviers' },
  { id: 'disruption', label: 'Disruption' },
]

export type LevierId = keyof Leviers

interface State {
  tab: Tab
  leviers: Leviers
  /** Dernier levier manipulé : pilote la courbe affichée. */
  focus: LevierId
  scenario: ScenarioId
  setTab: (t: Tab) => void
  setLevier: (id: LevierId, v: number) => void
  setFocus: (id: LevierId) => void
  setScenario: (s: ScenarioId) => void
  reset: () => void
}

const tabFromHash = (): Tab => {
  const h = window.location.hash.replace('#/', '') as Tab
  return TABS.some((t) => t.id === h) ? h : 'ensemble'
}

export const useSim = create<State>((set) => ({
  tab: tabFromHash(),
  leviers: { ...LEVIERS_V9 },
  focus: 'merAfrique',
  scenario: 'central',
  setTab: (tab) => {
    window.history.replaceState(null, '', `#/${tab}`)
    set({ tab })
  },
  setLevier: (id, v) => set((s) => ({ leviers: { ...s.leviers, [id]: v }, focus: id })),
  setFocus: (focus) => set({ focus }),
  setScenario: (scenario) => set({ scenario }),
  reset: () => set({ leviers: { ...LEVIERS_V9 } }),
}))

export const isBaseline = (l: Leviers) =>
  (Object.keys(LEVIERS_V9) as LevierId[]).every((k) => Math.abs(l[k] - LEVIERS_V9[k]) < 1e-9)
