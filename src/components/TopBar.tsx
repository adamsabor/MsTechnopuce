import { Columns3, Lock, Play, Search } from 'lucide-react'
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

function Btn({ onClick, children, label, k, on }: { onClick: () => void; children: React.ReactNode; label: string; k: string; on?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={`${label} (${k})`}
      aria-label={label}
      className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors duration-150 ${
        on ? 'bg-white text-ink shadow-[0_0_0_1px_rgba(15,27,45,.08)]' : 'text-ink-2 hover:bg-track/80'
      }`}
    >
      {children}
    </button>
  )
}

export function TopBar() {
  const tab = useSim((s) => s.tab)
  const setTab = useSim((s) => s.setTab)
  const setPalette = useSim((s) => s.setPalette)
  const setPresentation = useSim((s) => s.setPresentation)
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
        <div className="flex items-center gap-1">
          <Btn onClick={() => setPalette(true)} label="Barre de commande" k="⌘K">
            <Search size={14} />
            <kbd className="hidden rounded border border-line bg-white/70 px-1 font-sans text-[10px] leading-[14px] text-faint xl:inline">⌘K</kbd>
          </Btn>
          <Btn onClick={() => setTab('comparer')} label="Comparer" k="C" on={tab === 'comparer'}>
            <Columns3 size={14} />
            <span className="hidden xl:inline">Comparer</span>
          </Btn>
          <Btn onClick={() => setPresentation(true)} label="Présenter" k="P">
            <Play size={13} />
            <span className="hidden xl:inline">Présenter</span>
          </Btn>
          <div
            className="ml-2 hidden items-center gap-2 rounded-full border border-line bg-white py-1 pl-1.5 pr-3 text-[12px] font-medium text-ink-2 lg:inline-flex"
            title="Les chiffres du dossier V9 (25/11/2026) ne sont jamais modifiés par le simulateur."
          >
            <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-white">
              <Lock size={11} strokeWidth={2.5} />
            </span>
            Baseline V9 verrouillée
          </div>
        </div>
      </div>
    </header>
  )
}
