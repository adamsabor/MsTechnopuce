import { Suspense, lazy, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { B, LEVIERS_V9, M7, budget, scenarioBudget, scoreSite, SCENARIOS } from '../engine'
import { int, meur, num, pct, signed } from '../format'
import { useSim } from '../store'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Bridge } from '../components/Bridge'
import { Runway } from '../components/Runway'
import { OriginBadge } from '../components/OriginBadge'
import { SCHEMA_PAYS } from '../schemaAfrique'

const Transformation = lazy(() => import('../components/Transformation'))

const SP = {
  BZV: Object.values(SCHEMA_PAYS).filter((p) => p.gateway === 'BZV'),
  JNB: Object.values(SCHEMA_PAYS).filter((p) => p.gateway === 'JNB'),
}

const v9 = budget(LEVIERS_V9)

function Fait({ k, v, o }: { k: string; v: string; o: 'S' | 'D' | 'C' | 'M' | 'H' | 'N' }) {
  return (
    <div className="border-t border-line pt-4">
      <div className="text-[13px] text-muted">{k}</div>
      <div className="mt-1 flex items-center gap-2 font-display text-[24px] font-semibold tracking-[-0.02em] text-ink tnum">
        {v}
        <OriginBadge o={o} />
      </div>
    </div>
  )
}

function Barres({ items }: { items: { k: string; avant: number; apres: number; pct?: number; o: 'D' }[] }) {
  const max = Math.max(...items.flatMap((i) => [i.avant, i.apres]))
  return (
    <div className="space-y-7">
      {items.map((it) => (
        <div key={it.k}>
          <div className="flex items-baseline justify-between">
            <span className="text-[15px] font-medium text-ink">{it.k}</span>
            <span className={`text-[15px] font-semibold tnum ${it.apres > it.avant ? 'text-alert' : 'text-accent-ink'}`}>
              {signed(it.pct ?? ((it.apres - it.avant) / it.avant) * 100, 0)} %
            </span>
          </div>
          {[
            { l: "Aujourd'hui", v: it.avant, c: 'bg-ink/15' },
            { l: 'Après', v: it.apres, c: it.apres > it.avant ? 'bg-alert' : 'bg-accent' },
          ].map((r, k) => (
            <div key={r.l} className="mt-2 grid grid-cols-[92px_1fr_80px] items-center gap-3">
              <span className="text-[12.5px] text-muted">{r.l}</span>
              <div className="h-[10px] rounded-full bg-line-soft">
                <motion.div
                  className={`h-full rounded-full ${r.c}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${(r.v / max) * 100}%` }}
                  transition={{ duration: 0.6, delay: 0.2 + k * 0.1, ease: [0.2, 0.7, 0.2, 1] }}
                />
              </div>
              <span className="text-right text-[13.5px] font-medium text-ink tnum">{meur(r.v)}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

interface Etape {
  eyebrow: string
  titre: string
  gros: { v: number; f: (v: number) => string; unite: string; from?: number }
  texte: string
  faits?: React.ReactNode
  visuel?: React.ReactNode
  /** Visuel sans marge intérieure (carte). */
  plein?: boolean
}

const ETAPES: Etape[] = [
  {
    eyebrow: 'Le constat',
    titre: 'Des envois éclatés, sans relais',
    gros: { v: B.afrique.totaux.envois_an_actuel, f: (v) => int(v), unite: 'envois / an vers l’Afrique', from: 0 },
    texte: `Shanghai expédie en direct vers ${B.afrique.pays.length} pays africains, ${int(B.afrique.totaux.kg_par_envoi_actuel)} kg par envoi en moyenne. L’Inde est livrée ville par ville, sans relais. Le budget transport et douane est de ${int(B.budget_sujet.total)} M€.`,
    faits: (
      <>
        <Fait k="Afrique" v={`${int(B.afrique.totaux.tonnes)} t`} o="S" />
        <Fait k="Inde, 19 villes" v={`${int(B.inde.totaux.tonnes)} t`} o="S" />
        <Fait k="Londres, convoi BRINKS" v={`${int(B.londres.tonnes)} t`} o="S" />
      </>
    ),
  },
  {
    eyebrow: 'La transformation',
    titre: 'De l’avion direct à un réseau maritime',
    gros: { v: B.durable.tonnes_reportees_mer_total, f: (v) => int(v), unite: 't par an passent de l’avion à la mer', from: 0 },
    texte: `Les envois directs en avion se replient sur deux gateways africains et un entrepôt indien, approvisionnés par la mer. Seuls Londres (délai de ${B.londres.delai_max_jours} jours) et l’Égypte, au départ de Johannesburg, restent en avion.`,
    visuel: (
      <Suspense fallback={<div className="h-[min(560px,62vh)] rounded-[12px] bg-[#E4EAF2]" />}>
        <Transformation />
      </Suspense>
    ),
    plein: true,
  },
  {
    eyebrow: 'Afrique',
    titre: 'Deux gateways au lieu de 900 envois directs',
    gros: { v: B.afrique.totaux.envois_an_cible, f: (v) => int(v), unite: 'envois groupés / an', from: B.afrique.totaux.envois_an_actuel },
    texte: `Tout le tonnage arrive par la mer aux deux gateways. Le Congo sert ${SP.BZV.length} pays, dont ${SP.BZV.filter((p) => p.mer).length} par feeders maritimes depuis Pointe-Noire ; Johannesburg sert ${SP.JNB.length} pays par la route, et l’Égypte par avion vers Le Caire. Sous ${pct(B.afrique.part_mer.seuil_critique)} de mer, le schéma coûterait plus cher qu’aujourd’hui.`,
    visuel: (
      <Barres
        items={[
          { k: `Johannesburg · ${int(B.afrique.gateways.JNB.chiffrage.tonnes)} t chiffrées`, avant: B.afrique.gateways.JNB.cout_avant, apres: B.afrique.gateways.JNB.cout_apres, pct: B.afrique.gateways.JNB.delta_pct, o: 'D' },
          { k: `Congo · ${int(B.afrique.gateways.BZV.chiffrage.tonnes)} t chiffrées`, avant: B.afrique.gateways.BZV.cout_avant, apres: B.afrique.gateways.BZV.cout_apres, pct: B.afrique.gateways.BZV.delta_pct, o: 'D' },
          { k: 'Afrique', avant: v9.afrique.avant, apres: v9.afrique.apres, o: 'D' },
        ]}
      />
    ),
  },
  {
    eyebrow: 'Inde',
    titre: 'Un entrepôt à Bhiwandi, exploité par un 3PL',
    gros: { v: -v9.inde.delta, f: (v) => num(v, 3), unite: 'M€ économisés par an', from: 0 },
    texte: `${pct(B.inde.part_mer.cible)} par conteneurs vers Nhava Sheva, camion jusqu’à Bhiwandi, puis un départ par semaine vers chacune des ${B.inde.villes.length} villes. L’avion ne sert plus qu’aux urgences validées. Ouverture en ${B.inde.options_5_ans.louer_3pl.ouverture_mois.join(' à ')} mois.`,
    faits: (
      <>
        <Fait k="Coût Inde" v={`${num(v9.inde.avant, 3)} → ${num(v9.inde.apres, 3)} M€`} o="D" />
        <Fait k="Score Bhiwandi · plan B Pune" v={`${int(scoreSite('Bhiwandi'))} · ${int(scoreSite('Pune'))}`} o="D" />
        <Fait k="Surface louée · besoin an 5" v={`${int(B.inde.surface.louee_m2)} · ${int(B.inde.surface.besoin_m2_an5)} m²`} o="C" />
      </>
    ),
  },
  {
    eyebrow: 'Londres',
    titre: 'Sécuriser l’emballage plutôt que le convoi',
    gros: { v: B.londres.gain_par_10pct_meur, f: (v) => num(v, 1), unite: 'M€ par tranche de 10 % du poste sécurisé', from: 0 },
    texte: `${B.londres.retenu}. Le gain n’est pas compté dans le budget tant que VISA et MasterCard n’ont pas validé l’emballage scellé.`,
    faits: (
      <>
        <Fait k="Vols par semaine" v={String(B.londres.vols_par_semaine)} o="S" />
        <Fait k="Délai maximal" v={`${B.londres.delai_max_jours} jours`} o="S" />
        <Fait k="Coût BRINKS actuel" v="n.c." o="N" />
      </>
    ),
  },
  {
    eyebrow: 'Budget',
    titre: 'Sous le plafond dans les trois scénarios',
    gros: { v: v9.total, f: (v) => num(v), unite: `M€ pour un plafond de ${int(B.budget_scenarios.plafond)} M€`, from: B.budget_sujet.total },
    texte: `Gain de ${num(B.budget_scenarios.gain.stress)} à ${num(B.budget_scenarios.gain.favorable)} M€ par an ; même en stress, il reste ${num(B.budget_scenarios.plafond - scenarioBudget('stress').total)} M€ sous le plafond. Point mort Afrique du modèle : ${pct(M7.afrique.seuil_rentabilite, 0)} de mer, pour une cible de ${pct(B.afrique.part_mer.cible)}.`,
    visuel: (
      <div className="space-y-10">
        <Bridge sujet={v9.sujet} plafond={v9.plafond} v={{ afrique: v9.afrique.delta, inde: v9.inde.delta, total: v9.total }} />
        <Runway
          points={SCENARIOS.map((s) => ({ id: s.id, label: s.label, value: scenarioBudget(s.id).total }))}
          active="central"
          plafond={B.budget_scenarios.plafond}
          onPick={() => {}}
        />
      </div>
    ),
  },
  {
    eyebrow: 'Déploiement',
    titre: 'Six vagues, chacune sous condition',
    gros: { v: B.deploiement.length, f: (v) => int(v), unite: 'vagues, de la préparation aux relais', from: 0 },
    texte: 'On n’ouvre la vague suivante que si la condition de la précédente est tenue. Les indicateurs sont suivis chaque mois dans le TMS.',
    visuel: (
      <ol className="space-y-3">
        {B.deploiement.map((d, k) => (
          <motion.li
            key={d.vague}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: 0.15 + k * 0.06 }}
            className="grid grid-cols-[32px_1fr] gap-3"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-ink font-display text-[13px] font-semibold text-white">{d.vague}</span>
            <div>
              <div className="text-[15px] font-semibold text-ink">{d.nom}</div>
              <div className="text-[12.5px] leading-relaxed text-muted">{d.condition ?? d.perimetre}</div>
            </div>
          </motion.li>
        ))}
      </ol>
    ),
  },
]

export function Presentation() {
  const open = useSim((s) => s.presentation)
  const setOpen = useSim((s) => s.setPresentation)
  const [i, setI] = useState(0)

  useEffect(() => {
    if (!open) return
    setI(0)
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) (e.preventDefault(), setI((v) => Math.min(ETAPES.length - 1, v + 1)))
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) (e.preventDefault(), setI((v) => Math.max(0, v - 1)))
      else if (e.key === 'Home') setI(0)
      else if (e.key === 'End') setI(ETAPES.length - 1)
      else if (e.key === 'Escape') setOpen(false)
      else if (/^[1-9]$/.test(e.key) && Number(e.key) <= ETAPES.length) setI(Number(e.key) - 1)
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, setOpen])

  const e = ETAPES[i]
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex flex-col bg-bg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-label="Présentation"
        >
          <header className="flex h-16 items-center justify-between px-10">
            <div className="flex items-center gap-3 text-[13px] text-muted">
              <span className="font-display font-semibold text-ink">Technopuce</span>
              <span>Nouveau schéma de transport · équipe 3</span>
            </div>
            <div className="flex items-center gap-1.5">
              {ETAPES.map((x, k) => (
                <button key={k} onClick={() => setI(k)} aria-label={`Étape ${k + 1} : ${x.eyebrow}`} className="py-2">
                  <span className={`block h-[4px] rounded-full transition-all duration-200 ${k === i ? 'w-8 bg-accent' : k < i ? 'w-5 bg-ink/30' : 'w-5 bg-track'}`} />
                </button>
              ))}
            </div>
            <button onClick={() => setOpen(false)} aria-label="Quitter la présentation" className="rounded-md p-2 text-muted hover:bg-line-soft hover:text-ink">
              <X size={18} />
            </button>
          </header>

          <div className="relative flex-1 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.section
                key={i}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
                className="mx-auto grid h-full max-w-[1280px] items-center gap-16 px-10 pb-10 lg:grid-cols-[1.05fr_1fr]"
              >
                <div>
                  <div className="eyebrow !text-[12px]">
                    {i + 1} / {ETAPES.length} · {e.eyebrow}
                  </div>
                  <h2 className="mt-4 max-w-[18ch] font-display text-[44px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink xl:text-[52px]">{e.titre}</h2>
                  <div className="mt-10 flex items-end gap-4">
                    <AnimatedNumber
                      value={e.gros.v}
                      from={e.gros.from}
                      format={e.gros.f}
                      className="font-display text-[120px] font-semibold leading-[0.85] tracking-[-0.045em] text-accent xl:text-[144px]"
                    />
                  </div>
                  <div className="mt-4 max-w-[34ch] text-[17px] text-ink-2">{e.gros.unite}</div>
                  <p className="mt-8 max-w-[56ch] text-[15.5px] leading-relaxed text-muted">{e.texte}</p>
                </div>
                <div className={e.plein ? 'card p-2' : 'card p-10'}>{e.visuel ?? <div className="grid gap-6">{e.faits}</div>}</div>
              </motion.section>
            </AnimatePresence>
          </div>

          <footer className="flex h-12 items-center justify-between px-10 text-[12px] text-faint">
            <span>Chiffres du dossier verrouillé · 30/11/2026</span>
            <span>← → pour naviguer · 1–{ETAPES.length} pour sauter · Échap pour quitter</span>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
