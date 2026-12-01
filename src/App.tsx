import { Suspense, lazy, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from './components/TopBar'
import { OriginLegend } from './components/OriginBadge'
import { Overview } from './screens/Overview'
import { Disruption } from './screens/Disruption'
import { Historique } from './screens/Historique'
import { Compare } from './screens/Compare'
import { PourquoiPanel } from './components/Pourquoi'
import { Presentation, RetourSoutenance } from './screens/Presentation'
import { CommandBar } from './components/CommandBar'

const MapScreen = lazy(() => import('./screens/MapScreen'))
import { TABS, useSim } from './store'
import { titreEnsemble } from './copy'

function useShortcuts() {
  const { setTab, reset, setPalette, setPresentation, enregistrer } = useSim()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useSim.getState()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette(!st.palette)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || st.palette || st.presentation) return
      const t = e.target as HTMLElement
      if (t.tagName === 'TEXTAREA' || t.isContentEditable || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range')) return
      const k = e.key.toLowerCase()
      const n = Number(e.key)
      if (n >= 1 && n <= TABS.length) setTab(TABS[n - 1].id)
      else if (k === 'r') reset()
      else if (k === 'p') setPresentation(true)
      else if (k === 'c') setTab('comparer')
      else if (k === 's') enregistrer()
      else if (k === '/') (e.preventDefault(), setPalette(true))
    }
    const onHash = () => {
      const h = window.location.hash.replace('#/', '')
      if (h === 'leviers') setTab('carte')
      else if ([...TABS.map((x) => x.id), 'comparer'].includes(h as any)) setTab(h as any)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('hashchange', onHash)
    }
  }, [setTab, reset, setPalette, setPresentation, enregistrer])
}

const TITLES: Record<string, { h: string; p: string }> = {
  ensemble: { h: '', p: "Nouveau schéma de transport Afrique et Inde, chiffré sur le dossier du 30/11. Cliquez sur un chiffre pour voir son calcul." },
  carte: { h: 'Scénarios et carte', p: 'Choisissez un scénario, comparez-le à un autre sur la carte, puis personnalisez ses hypothèses.' },
  historique: { h: 'Ce que le passé nous apprend', p: 'Des crises réelles depuis 2020, un verdict simple par risque, et l’avis de l’IA pour l’année à venir.' },
  disruption: { h: 'Et si le réseau est perturbé ?', p: 'Choisissez un risque et une intensité : l’IA imagine la crise et l’analyse avec le dossier, le moteur la chiffre.' },
  comparer: { h: 'Comparer les scénarios', p: 'Stress, central et favorable du modèle V7, face à vos scénarios personnalisés : budget et hypothèses côte à côte.' },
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
      <main className={tab === 'carte' ? 'px-4 pb-4 pt-4 lg:px-5' : 'mx-auto max-w-[1320px] px-6 pb-16 pt-10 lg:px-10'}>
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {tab === 'carte' ? (
              <h1 className="sr-only">{h}</h1>
            ) : (
              <div className="mb-8">
                <h1 className="font-display text-[30px] font-semibold tracking-[-0.025em] text-ink">{h}</h1>
                <p className="mt-1.5 text-[15px] text-muted">{t.p}</p>
              </div>
            )}
            {tab === 'ensemble' && <Overview />}
            {tab === 'carte' && (
              <Suspense fallback={<div className="card h-[calc(100vh-96px)] min-h-[680px]" />}>
                <MapScreen />
              </Suspense>
            )}
            {tab === 'disruption' && <Disruption />}
            {tab === 'historique' && <Historique />}
            {tab === 'comparer' && <Compare />}
          </motion.div>
        </AnimatePresence>
      </main>
      <CommandBar />
      <Presentation />
      <RetourSoutenance />
      <PourquoiPanel />
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 py-5 lg:px-10">
          <OriginLegend />
          <span className="text-[12px] text-faint">Dossier MS Technopuce · équipe 3 · version du 30/11/2026</span>
        </div>
      </footer>
    </div>
  )
}
