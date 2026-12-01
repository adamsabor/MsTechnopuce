import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CornerDownLeft, Search } from 'lucide-react'
import { analyser, EXEMPLES, type Commande } from '../parser'
import { RISKS } from '../disruption'
import { useSim } from '../store'
import { useCrise } from '../ia/store'

const NAV: Commande[] = [
  { type: 'aller', tab: 'ensemble', label: "Vue d'ensemble" },
  { type: 'aller', tab: 'carte', label: 'Scénarios et carte' },
  { type: 'aller', tab: 'disruption', label: 'Disruption' },
  { type: 'aller', tab: 'historique', label: 'Historique et prévisions' },
  { type: 'aller', tab: 'comparer', label: 'Comparer les réglages' },
  { type: 'action', action: 'presenter', label: 'Lancer la présentation' },
  { type: 'action', action: 'enregistrer', label: 'Enregistrer le réglage actuel' },
  { type: 'action', action: 'baseline', label: 'Revenir au dossier' },
]

interface Item {
  key: string
  titre: string
  sous?: string
  cmd: Commande | { type: 'texte'; texte: string } | { type: 'crise'; texte: string }
}

export function useExec() {
  const s = useSim()
  return (c: Commande) => {
    if (c.type === 'aller') s.setTab(c.tab)
    else if (c.type === 'action') {
      if (c.action === 'presenter') s.setPresentation(true)
      if (c.action === 'baseline') s.reset()
      if (c.action === 'enregistrer') s.enregistrer()
    } else {
      s.remplirChoc(c.risk, c.params)
      useCrise.getState().setChoisi(c.risk)
      s.setTab('disruption')
    }
  }
}

export function CommandBar() {
  const open = useSim((s) => s.palette)
  const setOpen = useSim((s) => s.setPalette)
  const exec = useExec()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQ('')
      setI(0)
      setTimeout(() => input.current?.focus(), 10)
    }
  }, [open])

  const parsed = useMemo(() => analyser(q), [q])

  const items: Item[] = useMemo(() => {
    const out: Item[] = []
    // Texte long : proposé à la cellule de crise (modèle de langue + dossier).
    if (q.trim().length >= 25) {
      out.push({ key: 'crise', titre: 'Analyser cette alerte dans la cellule de crise', sous: 'Recherche dans le dossier, analyse par le modèle, chiffrage par le moteur', cmd: { type: 'crise', texte: q.trim() } })
    }
    if (parsed?.type === 'risque') {
      const r = RISKS[parsed.risk]
      const manquants = r.params.filter((p) => parsed.params[p.id] == null).map((p) => p.label.toLowerCase())
      out.push({
        key: 'parsed',
        titre: `${parsed.risk} · ${r.court}`,
        sous: [parsed.lu.length ? `Lu : ${parsed.lu.join(', ')}` : 'Aucun chiffre lu', manquants.length ? `à fixer : ${manquants.join(', ')}` : 'tous les paramètres lus'].join(' · '),
        cmd: parsed,
      })
    } else if (parsed) {
      out.push({ key: 'parsed', titre: parsed.label, cmd: parsed })
    }
    if (!q.trim()) {
      for (const e of EXEMPLES) out.push({ key: e, titre: e, sous: 'Exemple de perturbation', cmd: { type: 'texte', texte: e } })
    }
    const t = q.trim().toLowerCase()
    for (const n of NAV) {
      if (n.type === 'risque') continue
      if (parsed && parsed.type !== 'risque' && n.label === parsed.label) continue
      if (!t || n.label.toLowerCase().includes(t)) out.push({ key: n.label, titre: n.label, cmd: n })
    }
    return out
  }, [parsed, q])

  const run = (it: Item | undefined) => {
    if (!it) return
    if (it.cmd.type === 'texte') {
      setQ(it.cmd.texte)
      setI(0)
      return
    }
    if (it.cmd.type === 'crise') {
      setOpen(false)
      const c = useCrise.getState()
      c.setAlerte(it.cmd.texte)
      useSim.getState().setTab('disruption')
      c.lancer(useSim.getState().leviers)
      return
    }
    setOpen(false)
    exec(it.cmd)
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), setI((v) => Math.min(items.length - 1, v + 1)))
    else if (e.key === 'ArrowUp') (e.preventDefault(), setI((v) => Math.max(0, v - 1)))
    else if (e.key === 'Enter') (e.preventDefault(), run(items[i]))
    else if (e.key === 'Escape') (e.preventDefault(), setOpen(false))
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/25 px-4 pt-[13vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-label="Barre de commande"
            className="w-full max-w-[640px] overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_24px_64px_-24px_rgba(15,27,45,.45)]"
            initial={{ y: -8, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <div className="flex items-center gap-3 border-b border-line px-5">
              <Search size={18} className="shrink-0 text-muted" />
              <input
                ref={input}
                value={q}
                onChange={(e) => (setQ(e.target.value), setI(0))}
                onKeyDown={onKey}
                placeholder="Décrivez une perturbation ou une action…"
                className="h-14 w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-faint"
                aria-label="Commande"
              />
              <kbd className="shrink-0 rounded border border-line px-1.5 text-[11px] leading-[18px] text-faint">Échap</kbd>
            </div>
            <ul className="max-h-[360px] overflow-y-auto p-2" role="listbox">
              {items.map((it, k) => (
                <li
                  key={it.key}
                  role="option"
                  aria-selected={k === i}
                  onMouseEnter={() => setI(k)}
                  onClick={() => run(it)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-[9px] px-3 py-2.5 transition-colors duration-100 ${
                    k === i ? 'bg-accent-soft' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`truncate text-[14px] ${it.key === 'parsed' || it.key === 'crise' ? 'font-semibold text-ink' : 'text-ink-2'}`}>{it.titre}</div>
                    {it.sous && <div className="mt-0.5 truncate text-[12px] text-muted">{it.sous}</div>}
                  </div>
                  {k === i ? (
                    <CornerDownLeft size={14} className="shrink-0 text-accent" />
                  ) : (
                    <ArrowRight size={14} className="shrink-0 text-faint opacity-0" />
                  )}
                </li>
              ))}
              {items.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-muted">Aucune commande reconnue.</li>}
            </ul>
            <div className="flex items-center justify-between border-t border-line bg-[#FBFBFC] px-5 py-2.5 text-[11.5px] text-muted">
              <span>Phrase courte : mots-clés, hors ligne. Alerte longue : cellule de crise. Les paramètres lus restent à valider.</span>
              <span className="tnum">↑ ↓ · Entrée</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
