import { Lock } from 'lucide-react'
import { TABS, useSim } from '../store'
import { Segmented } from './Segmented'

function Logo() {
  return (
    <div className="flex items-center gap-3">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#0F1B2D" />
        <rect x="9" y="9" width="14" height="14" rx="3" fill="none" stroke="#fff" strokeWidth="2" />
        <rect x="13" y="13" width="6" height="6" rx="1" fill="#1B5FC1" />
        <path d="M16 4v5M16 23v5M4 16h5M23 16h5" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
      </svg>
      <div className="leading-tight">
        <div className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">Technopuce</div>
        <div className="text-[11px] text-muted">Simulateur transport · équipe 3</div>
      </div>
    </div>
  )
}

export function TopBar() {
  const tab = useSim((s) => s.tab)
  const setTab = useSim((s) => s.setTab)
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-6 px-6 lg:px-10">
        <Logo />
        <nav aria-label="Écrans">
          <Segmented
            layoutId="nav-pill"
            value={tab}
            onChange={setTab}
            options={TABS.map((t, i) => ({ id: t.id, label: t.label, hint: String(i + 1) }))}
          />
        </nav>
        <div
          className="hidden items-center gap-2 rounded-full border border-line bg-white py-1 pl-2 pr-3 text-[12px] font-medium text-ink-2 md:inline-flex"
          title="Les chiffres du dossier V9 (25/11/2026) ne sont jamais modifiés par le simulateur."
        >
          <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-white">
            <Lock size={11} strokeWidth={2.5} />
          </span>
          Baseline V9 verrouillée
        </div>
      </div>
    </header>
  )
}
