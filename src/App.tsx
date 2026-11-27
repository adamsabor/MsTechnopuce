import { Suspense, lazy, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from './components/TopBar'
import { OriginLegend } from './components/OriginBadge'
import { Overview } from './screens/Overview'
import { Levers } from './screens/Levers'
import { Soon } from './screens/Soon'

const MapScreen = lazy(() => import('./screens/MapScreen'))
import { TABS, useSim } from './store'
import { titreEnsemble } from './copy'

function useShortcuts() {
  const setTab = useSim((s) => s.setTab)
  const reset = useSim((s) => s.reset)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range')) return
      const n = Number(e.key)
      if (n >= 1 && n <= TABS.length) setTab(TABS[n - 1].id)
      if (e.key === 'r' || e.key === 'R') reset()
    }
    const onHash = () => {
      const h = window.location.hash.replace('#/', '')
      const tab = TABS.find((x) => x.id === h)
      if (tab) setTab(tab.id)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('hashchange', onHash)
    }
  }, [setTab, reset])
}

const TITLES: Record<string, { h: string; p: string }> = {
  ensemble: { h: '', p: "Nouveau schéma de transport Afrique et Inde, chiffré sur la baseline V9 du dossier." },
  carte: { h: 'Réseau mer et air', p: 'Flux depuis Shanghai et Singapour vers les gateways, les villes et Heathrow.' },
  leviers: { h: 'Trois leviers, un budget', p: 'Déplacez un curseur : le budget se recalcule à partir des points du dossier et du modèle V7.' },
  disruption: { h: 'Et si le réseau est perturbé ?', p: 'Rejouez les risques du dossier et comparez les plans de repli.' },
}

export default function App() {
  useShortcuts()
  const tab = useSim((s) => s.tab)
  const scenario = useSim((s) => s.scenario)
  const t = TITLES[tab]
  const h = tab === 'ensemble' ? titreEnsemble(scenario) : t.h
  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="mx-auto max-w-[1320px] px-6 pb-16 pt-10 lg:px-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <div className="mb-8">
              <h1 className="font-display text-[30px] font-semibold tracking-[-0.025em] text-ink">{h}</h1>
              <p className="mt-1.5 text-[15px] text-muted">{t.p}</p>
            </div>
            {tab === 'ensemble' && <Overview />}
            {tab === 'leviers' && <Levers />}
            {tab === 'carte' && (
              <Suspense fallback={<div className="card h-[calc(100vh-232px)] min-h-[640px]" />}>
                <MapScreen />
              </Suspense>
            )}
            {tab === 'disruption' && (
              <Soon title="Disruption" phase={3} lines={['Barre de commande Ctrl/⌘ K', 'Frise 52 semaines', 'Plans de repli du dossier, chiffrés']} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 py-5 lg:px-10">
          <OriginLegend />
          <span className="text-[12px] text-faint">Dossier MS Technopuce · équipe 3 · baseline V9 du 25/11/2026</span>
        </div>
      </footer>
    </div>
  )
}
