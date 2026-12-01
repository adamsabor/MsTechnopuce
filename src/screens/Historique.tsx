import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, ExternalLink, FileUp, Loader2, Minus, X } from 'lucide-react'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, MarkAreaComponent, MarkPointComponent, TooltipComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { B } from '../engine'
import { int, num, pct } from '../format'
import { useSim } from '../store'
import { OriginBadge } from '../components/OriginBadge'
import { Segmented } from '../components/Segmented'
import { useCrise } from '../ia/store'
import { nombresDe } from '../ia/analyse'
import {
  CHANGE,
  COLONNES,
  EVENEMENTS_SOURCES,
  GROUPES,
  SAISONS,
  analyserImport,
  douzeMois,
  ecrireImport,
  groupeDe,
  lireImport,
  statChange,
  statistiques,
  type Devise,
  type Evenement,
} from '../historique/donnees'
import { evenements, usePrevision, type PrevisionGroupe } from '../historique/prevision'

echarts.use([LineChart, GridComponent, TooltipComponent, MarkAreaComponent, MarkPointComponent, SVGRenderer])

const enter = (i: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.22, delay: 0.04 * i, ease: [0.2, 0.7, 0.2, 1] },
})

const MOIS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const moisCourt = (m: string) => `${MOIS_FR[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`
const dateFr = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const INTENSITE = { moderee: 'Modérée', forte: 'Forte', extreme: 'Extrême' }
const NIVEAU_FOND = ['#F1F3F6', '#F6E3DF', '#ECB8AE', '#B42318']

// ---------------------------------------------------------------------------
// Frise : passé réel et 12 mois de prévision sur le même axe
// ---------------------------------------------------------------------------

function Frise({ evs, profils, choisi, onChoisir }: { evs: Evenement[]; profils: Record<string, number[]> | null; choisi: string | null; onChoisir: (id: string) => void }) {
  const [survol, setSurvol] = useState<{ e: Evenement; x: number; y: number } | null>(null)
  const mois = douzeMois()
  const t0 = Date.UTC(2020, 0, 1)
  const finPrev = Date.UTC(Number(mois[11].slice(0, 4)), Number(mois[11].slice(5)), 1)
  const W = 1180
  const G = 150
  const LANE = 34
  const TOP = 26
  const H = TOP + GROUPES.length * LANE + 8
  const x = (t: number) => G + ((t - t0) / (finPrev - t0)) * (W - G - 8)
  const ms = (d: string) => new Date(`${d}T00:00:00Z`).getTime()
  const debutPrev = Date.UTC(Number(mois[0].slice(0, 4)), Number(mois[0].slice(5)) - 1, 1)
  const ans = Array.from({ length: new Date(finPrev).getUTCFullYear() - 2020 + 1 }, (_, k) => 2020 + k)
  const nac = SAISONS.filter((s) => s.type === 'nouvel_an_chinois' && ms(s.debut) >= t0 && ms(s.debut) < finPrev)
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Frise des perturbations depuis 2020 et prévision sur 12 mois">
        {/* zone de prévision */}
        <rect x={x(debutPrev)} y={TOP - 6} width={x(finPrev) - x(debutPrev)} height={H - TOP + 4} fill="#1B5FC1" opacity={0.04} rx={6} />
        <text x={x(debutPrev) + 6} y={TOP - 12} fontSize="10.5" fill="#154C9C" fontFamily="Inter" fontWeight="600">
          PRÉVISION 12 MOIS
        </text>
        {ans.map((a) => (
          <g key={a}>
            <line x1={x(Date.UTC(a, 0, 1))} x2={x(Date.UTC(a, 0, 1))} y1={TOP - 4} y2={H} stroke="#E3E6EB" />
            <text x={x(Date.UTC(a, 0, 1)) + 4} y={TOP - 12} fontSize="11" fill="#9AA3B0" fontFamily="Inter">
              {a}
            </text>
          </g>
        ))}
        {/* nouvel an chinois */}
        {nac.map((s) => (
          <g key={s.id}>
            <title>{`${s.titre} : ${dateFr(s.debut)} · ${s.effet}`}</title>
            <path d={`M${x(ms(s.debut))},${TOP + LANE * 5 + 4} l4,6 l-4,6 l-4,-6z`} fill="#647082" />
          </g>
        ))}
        {GROUPES.map((g, k) => {
          const y = TOP + k * LANE
          const profil = profils?.[g.id]
          return (
            <g key={g.id}>
              <line x1={G} x2={W - 8} y1={y + LANE / 2} y2={y + LANE / 2} stroke="#EEF0F3" />
              <text x={0} y={y + LANE / 2 + 4} fontSize="11.5" fill="#0F1B2D" fontFamily="Inter" fontWeight="600">
                {g.registre ? g.id : '—'}
              </text>
              <text x={34} y={y + LANE / 2 + 4} fontSize="11" fill="#6B7685" fontFamily="Inter">
                {g.titre.length > 20 ? g.titre.slice(0, 19) + '…' : g.titre}
              </text>
              {profil?.map((v, m) => {
                const a = Date.UTC(Number(mois[m].slice(0, 4)), Number(mois[m].slice(5)) - 1, 1)
                const b = Date.UTC(Number(mois[m].slice(0, 4)), Number(mois[m].slice(5)), 1)
                return (
                  <motion.rect
                    key={m}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2, delay: 0.03 * m + 0.02 * k }}
                    x={x(a) + 1}
                    y={y + 8}
                    width={Math.max(2, x(b) - x(a) - 2)}
                    height={LANE - 16}
                    rx={3}
                    fill={NIVEAU_FOND[v]}
                  >
                    <title>{`${g.titre} · ${moisCourt(mois[m])} : vigilance ${['faible', 'modérée', 'élevée', 'critique'][v]}`}</title>
                  </motion.rect>
                )
              })}
              {(() => {
                let finLabel = -Infinity
                return evs
                .filter((e) => groupeDe(e) === g.id)
                .map((e) => {
                  const a = x(ms(e.debut))
                  const b = e.fin ? x(ms(e.fin)) : x(debutPrev) - 2
                  const on = choisi === e.id
                  // Étiquette masquée si elle chevauche la précédente (le survol la montre).
                  const lx = a + Math.max(7, b - a) + 4
                  const label = lx > finLabel + 4
                  if (label) finLabel = lx + 26
                  return (
                    <g
                      key={e.id}
                      onMouseEnter={(ev) => setSurvol({ e, x: ev.nativeEvent.offsetX, y: ev.nativeEvent.offsetY })}
                      onMouseLeave={() => setSurvol(null)}
                      onClick={() => onChoisir(e.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={a}
                        y={y + 9}
                        width={Math.max(7, b - a)}
                        height={LANE - 18}
                        rx={4}
                        fill={e.importe ? '#647082' : '#0F1B2D'}
                        opacity={on ? 1 : 0.82}
                        stroke={on ? '#1B5FC1' : 'white'}
                        strokeWidth={on ? 2.5 : 1}
                        strokeDasharray={e.fin ? undefined : '3 2'}
                      />
                      {label && (
                        <text x={lx} y={y + LANE / 2 + 4} fontSize="10.5" fill="#3A4759" fontFamily="Inter" fontWeight="600">
                          {e.id}
                        </text>
                      )}
                    </g>
                  )
                })
              })()}
            </g>
          )
        })}
      </svg>
      {survol && (
        <div
          className="pointer-events-none absolute z-10 w-[280px] rounded-[10px] border border-line bg-white px-3 py-2 text-[12px] shadow-[0_8px_24px_-12px_rgba(15,27,45,.35)]"
          style={{ left: Math.min(survol.x + 12, 860), top: survol.y + 14 }}
        >
          <div className="font-semibold text-ink">
            {survol.e.id} · {survol.e.titre}
          </div>
          <div className="mt-0.5 text-muted">
            {dateFr(survol.e.debut)} → {survol.e.fin ? dateFr(survol.e.fin) : 'fin non vérifiée'}
            {survol.e.duree != null ? ` · ${survol.e.duree} j` : ''}
          </div>
          <div className="mt-1 text-[11.5px] leading-snug text-ink-2">{survol.e.mesure}</div>
          <div className="mt-1 text-[11px] text-faint">{survol.e.source}</div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Change BCE
// ---------------------------------------------------------------------------

function Change() {
  const [d, setD] = useState<Devise>('inr')
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)
  const st = useMemo(() => statChange(d), [d])
  useEffect(() => {
    if (!el.current) return
    chart.current ??= echarts.init(el.current, undefined, { renderer: 'svg' })
    const pire = CHANGE.findIndex((m) => m.mois === st.baisses3m.mois)
    chart.current.setOption(
      {
        animationDuration: 250,
        grid: { left: 44, right: 12, top: 14, bottom: 26 },
        tooltip: { trigger: 'axis', valueFormatter: (v: number) => num(v, 2), textStyle: { fontFamily: 'Inter', fontSize: 12 } },
        xAxis: {
          type: 'category',
          data: CHANGE.map((m) => m.mois),
          axisLabel: { color: '#9AA3B0', fontSize: 10.5, interval: 23, formatter: (v: string) => v.slice(0, 4) },
          axisLine: { lineStyle: { color: '#E3E6EB' } },
          axisTick: { show: false },
        },
        yAxis: { type: 'value', scale: true, axisLabel: { color: '#9AA3B0', fontSize: 10.5 }, splitLine: { lineStyle: { color: '#EEF0F3' } } },
        series: [
          {
            type: 'line',
            data: CHANGE.map((m) => m.eur[d]),
            showSymbol: false,
            lineStyle: { color: '#1B5FC1', width: 2 },
            markArea: pire >= 3 ? { silent: true, itemStyle: { color: 'rgba(180,35,24,0.08)' }, data: [[{ xAxis: CHANGE[pire - 3].mois }, { xAxis: CHANGE[pire].mois }]] } : undefined,
          },
        ],
      },
      true,
    )
    const r = () => chart.current?.resize()
    window.addEventListener('resize', r)
    return () => window.removeEventListener('resize', r)
  }, [d, st])
  useEffect(
    () => () => {
      chart.current?.dispose()
      chart.current = null
    },
    [],
  )
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Change de l’euro</div>
          <p className="mt-1 text-[12px] text-muted">Moyennes mensuelles BCE, {CHANGE[0].mois} → {CHANGE[CHANGE.length - 1].mois}</p>
        </div>
        <Segmented
          layoutId="devise-pill"
          size="sm"
          value={d}
          onChange={(v) => setD(v as Devise)}
          options={[
            { id: 'inr', label: 'INR' },
            { id: 'zar', label: 'ZAR' },
            { id: 'cny', label: 'CNY' },
            { id: 'usd', label: 'USD' },
          ]}
        />
      </div>
      <div ref={el} className="mt-2 h-[170px] w-full" />
      <div className="mt-1 grid grid-cols-3 gap-3 border-t border-line-soft pt-3">
        <Fait k={`EUR/${d.toUpperCase()} · ${moisCourt(st.dernier.mois)}`} v={num(st.dernier.eur[d], 2)} />
        <Fait k="Pire baisse de l’euro sur 3 mois" v={`−${num(st.baisses3m.max, 1)} %`} sous={`fin ${moisCourt(st.baisses3m.mois)}, zone rouge`} alerte />
        <Fait k="Baisses ≥ 5 % sur 3 mois" v={`${st.baissesFortes} / ${st.fenetres}`} sous={`9 fois sur 10 sous ${num(st.baisses3m.p90, 1)} %`} />
      </div>
    </div>
  )
}

function Fait({ k, v, sous, alerte }: { k: string; v: string; sous?: string; alerte?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-[10.5px] text-muted">{k}</div>
      <div className={`mt-0.5 text-[15px] font-semibold tnum ${alerte ? 'text-alert' : 'text-ink'}`}>{v}</div>
      {sous && <div className="truncate text-[10.5px] text-faint">{sous}</div>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Texte cité : [H03] et [S2]
// ---------------------------------------------------------------------------

function Cite({ t, douteux, onH }: { t: string; douteux: Set<string>; onH: (id: string) => void }) {
  const parts = t.split(/(\[[HS]\d+\])/g)
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[([HS])(\d+)\]$/)
        if (m)
          return (
            <button
              key={i}
              onClick={() => m[1] === 'H' && onH(`H${m[2].padStart(2, '0')}`)}
              className={`mx-[1px] inline-flex h-[17px] -translate-y-[1px] items-center rounded-[4px] px-1 align-middle text-[10.5px] font-semibold tnum ${
                m[1] === 'H' ? 'bg-ink/[0.07] text-ink hover:bg-ink hover:text-white' : 'bg-accent-soft text-accent-ink'
              }`}
              title={m[1] === 'H' ? 'Voir l’événement sur la frise' : 'Extrait du dossier'}
            >
              {m[1]}
              {m[2]}
            </button>
          )
        if (!douteux.size) return <span key={i}>{p}</span>
        const segs: React.ReactNode[] = []
        let rest = p
        for (const n of nombresDe(p)) {
          if (!douteux.has(n)) continue
          const j = rest.indexOf(n)
          if (j < 0) continue
          segs.push(rest.slice(0, j), <span key={segs.length} className="underline decoration-alert decoration-wavy underline-offset-[3px]" title="Chiffre introuvable dans le contexte">{n}</span>)
          rest = rest.slice(j + n.length)
        }
        segs.push(rest)
        return <span key={i}>{segs}</span>
      })}
    </>
  )
}

// ---------------------------------------------------------------------------
// Carte de prévision d'un groupe
// ---------------------------------------------------------------------------

function CartePrevision({ p, base, douteux, onH }: { p: PrevisionGroupe; base: number; douteux: Set<string>; onH: (id: string) => void }) {
  const g = GROUPES.find((x) => x.id === p.groupe)!
  const ecart = p.probabilite - base
  const mois = douzeMois()
  return (
    <div className="card flex flex-col p-5">
      <div className="flex items-center gap-2">
        <span className="rounded-[6px] bg-ink px-1.5 py-[2px] text-[10.5px] font-semibold text-white">{g.registre ? g.id : 'Hors registre'}</span>
        <span className="truncate text-[12.5px] font-semibold text-ink">{g.titre}</span>
      </div>
      <div className="mt-3 flex items-end gap-2">
        <span className={`font-display text-[34px] font-semibold leading-none tracking-[-0.03em] tnum ${p.probabilite >= 0.5 ? 'text-alert' : 'text-ink'}`}>{pct(p.probabilite)}</span>
        <span className="mb-1 inline-flex items-center gap-0.5 text-[11.5px] text-muted tnum">
          {Math.abs(ecart) < 0.02 ? <Minus size={12} /> : ecart > 0 ? <ArrowUpRight size={12} className="text-alert" /> : <ArrowDownRight size={12} className="text-accent" />}
          base {pct(base)}
        </span>
      </div>
      <div className="mt-0.5 text-[11px] text-faint">probabilité d’au moins un épisode sur 12 mois</div>
      <div className="mt-3 flex gap-[3px]" aria-label="Vigilance mois par mois">
        {p.profil.map((v, k) => (
          <div key={k} title={`${moisCourt(mois[k])} : ${['faible', 'modérée', 'élevée', 'critique'][v]}`} className="h-[18px] flex-1 rounded-[3px]" style={{ background: NIVEAU_FOND[v] }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-faint">
        <span>{moisCourt(mois[0])}</span>
        <span>{moisCourt(mois[11])}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11.5px]">
        <span className="rounded-[6px] bg-line-soft px-1.5 py-[2px] text-ink-2">Intensité {INTENSITE[p.intensite].toLowerCase()}</span>
        {p.mois_critiques.map((m) => (
          <span key={m} className="rounded-[6px] bg-alert-soft px-1.5 py-[2px] font-medium text-alert">
            {moisCourt(m)}
          </span>
        ))}
      </div>
      {p.justification && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-ink-2">
          <Cite t={p.justification} douteux={douteux} onH={onH} />
        </p>
      )}
      {p.signaux.length > 0 && (
        <ul className="mt-auto space-y-0.5 pt-3 text-[11.5px] text-muted">
          {p.signaux.map((s) => (
            <li key={s} className="flex gap-1.5">
              <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-faint" />
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Écran
// ---------------------------------------------------------------------------

const niveauP = (p: number) => (p < 0.2 ? 0 : p < 0.5 ? 1 : 2)
const NIVEAU_I: Record<string, number> = { Faible: 0, Moyen: 1, Élevé: 2 }

export function Historique() {
  const leviers = useSim((s) => s.leviers)
  const setTab = useSim((s) => s.setTab)
  const pv = usePrevision()
  const { recoter, cotations } = useCrise()
  const evs = useMemo(() => evenements(pv.imports), [pv.imports])
  const st = useMemo(() => statistiques(evs), [evs])
  const [choisi, setChoisi] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [applique, setApplique] = useState<{ changes: string[]; total: number } | null>(null)
  const fichier = useRef<HTMLInputElement>(null)
  const detail = evs.find((e) => e.id === choisi) ?? null
  const enCours = ['calcul', 'modele', 'controle'].includes(pv.etape)
  const r = pv.resultat
  const douteux = useMemo(() => new Set(pv.chiffres.filter((c) => !c.ok).map((c) => c.brut)), [pv.chiffres])
  const profils = r ? Object.fromEntries(r.previsions.map((p) => [p.groupe, p.profil])) : null

  const importer = async (f: File) => {
    const { lignes, rejetees } = analyserImport(await f.text())
    const ids = new Set(EVENEMENTS_SOURCES.map((e) => e.id))
    const propres = lignes.filter((l) => !ids.has(l.id))
    ecrireImport(propres)
    pv.setImports(lireImport())
    setMsg(`${propres.length} ligne${propres.length > 1 ? 's' : ''} importée${propres.length > 1 ? 's' : ''}${rejetees ? `, ${rejetees} rejetée${rejetees > 1 ? 's' : ''} (colonnes ou dates invalides)` : ''}${lignes.length - propres.length ? `, ${lignes.length - propres.length} déjà présente(s)` : ''}.`)
  }
  const modeleCsv = `data:text/csv;charset=utf-8,${encodeURIComponent(
    `${COLONNES.join(',')}\nE01,2025-03-10,2025-03-24,R1,grève,Port de Durban,durban,Exemple : grève des remorqueurs,14,6,,Mesure observée,Source de l'équipe,https://\n`,
  )}`
  const appliquer = () => {
    if (!r) return
    const changes: string[] = []
    let total = 0
    for (const p of r.previsions) {
      const reg = B.risques.find((x) => x.id === p.groupe)
      if (!reg) continue
      const i = cotations[p.groupe]?.i ?? NIVEAU_I[reg.impact]
      const niv = niveauP(p.probabilite)
      const dossierP = { Faible: 0, Moyenne: 1, Élevée: 2 }[reg.probabilite as 'Faible'] ?? 1
      total++
      const identique = niv === dossierP && i === NIVEAU_I[reg.impact]
      if (!identique) changes.push(p.groupe)
      recoter(p.groupe, identique ? null : { p: niv, i })
    }
    setApplique({ changes, total })
  }

  return (
    <div className="space-y-6">
      {/* ---------- en-tête ---------- */}
      <motion.section {...enter(0)} className="card p-7">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-[640px]">
            <div className="eyebrow">Historique et prévisions</div>
            <h2 className="mt-1 font-display text-[24px] font-semibold tracking-[-0.02em] text-ink">Ce que le passé dit des 12 prochains mois</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              Des perturbations réelles, sourcées, sur le réseau de Technopuce. Le simulateur en tire des fréquences ; le modèle les projette sur les 12 prochains mois, avec la
              saisonnalité, le change BCE et le dossier.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              onClick={() => (setApplique(null), pv.prevoir(leviers))}
              disabled={enCours}
              className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-semibold text-white transition-colors hover:bg-accent-ink disabled:bg-accent/70"
            >
              {enCours ? <Loader2 size={16} className="animate-spin" /> : null}
              {enCours ? (pv.etape === 'calcul' ? 'Calcul des fréquences…' : pv.etape === 'modele' ? 'Le modèle prévoit…' : 'Contrôle des chiffres…') : r ? 'Relancer la prévision' : 'Prévoir les 12 prochains mois'}
            </button>
            {pv.etape === 'fini' && (
              <span className="text-[11px] text-faint tnum">
                {pv.locale ? 'Prévision de base, sans modèle' : `Modèle ${pv.modele?.split('/').pop()?.replace(':free', '')}`} · {num(pv.duree / 1000, 1)} s
                {pv.chiffres.length ? ` · ${pv.chiffres.filter((c) => c.ok).length}/${pv.chiffres.length} chiffres retrouvés` : ''}
              </span>
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line-soft pt-4 text-[12.5px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="font-semibold text-ink tnum">{EVENEMENTS_SOURCES.length}</span> événements réels sourcés <OriginBadge o="HIST" />
          </span>
          <span>
            <span className="font-semibold text-ink tnum">{CHANGE.length}</span> mois de change BCE
          </span>
          <span>
            <span className="font-semibold text-ink tnum">{SAISONS.length}</span> repères saisonniers
          </span>
          {pv.imports.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="font-semibold text-ink tnum">{pv.imports.length}</span> lignes importées par l’équipe
              <button onClick={() => (ecrireImport([]), pv.setImports([]), setMsg('Import retiré.'))} className="text-accent hover:underline">
                retirer
              </button>
            </span>
          )}
          <span className="ml-auto flex items-center gap-3">
            <a href={modeleCsv} download="modele_historique.csv" className="text-[12px] text-muted hover:text-ink">
              Modèle CSV
            </a>
            <button
              onClick={() => fichier.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => (e.preventDefault(), e.dataTransfer.files[0] && importer(e.dataTransfer.files[0]))}
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-dashed border-faint px-3 text-[12px] font-medium text-ink-2 hover:border-accent hover:text-accent-ink"
            >
              <FileUp size={13} /> Importer vos données (CSV)
            </button>
            <input ref={fichier} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && importer(e.target.files[0])} />
          </span>
        </div>
        {msg && (
          <div className="mt-3 flex items-center justify-between rounded-[9px] bg-accent-soft px-3 py-2 text-[12px] text-accent-ink">
            {msg}
            <button onClick={() => setMsg(null)} aria-label="Fermer">
              <X size={13} />
            </button>
          </div>
        )}
      </motion.section>

      {/* ---------- frise ---------- */}
      <motion.section {...enter(1)} className="card p-7">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="eyebrow">Perturbations depuis 2020{r ? ' et vigilance prévue' : ''}</h3>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-5 rounded-[3px] bg-ink/80" /> événement réel
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-5 rounded-[3px] border border-dashed border-ink/60 bg-ink/40" /> fin non vérifiée
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="8" height="12" aria-hidden>
                <path d="M4,0 l4,6 l-4,6 l-4,-6z" fill="#647082" />
              </svg>
              nouvel an chinois
            </span>
            {r && (
              <span className="inline-flex items-center gap-1">
                vigilance
                {NIVEAU_FOND.map((c, k) => (
                  <span key={k} className="h-2.5 w-3.5 rounded-[2px]" style={{ background: c }} />
                ))}
              </span>
            )}
          </div>
        </div>
        <Frise evs={evs} profils={profils} choisi={choisi} onChoisir={setChoisi} />
        <AnimatePresence>
          {detail && (
            <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="mt-3 flex items-start justify-between gap-4 rounded-[10px] bg-[#FBFBFC] px-4 py-3 ring-1 ring-line">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold text-ink">
                    {detail.id} · {detail.titre}
                  </span>
                  <OriginBadge o={detail.importe ? 'C' : 'HIST'} />
                </div>
                <div className="mt-0.5 text-[12px] text-muted">
                  {detail.lieu} · {dateFr(detail.debut)} → {detail.fin ? dateFr(detail.fin) : 'fin non vérifiée'}
                  {detail.duree != null ? ` · ${detail.duree} jours` : ''}
                  {detail.retard != null ? ` · attente jusqu'à ${detail.retard} j` : ''}
                  {detail.hausseFret != null ? ` · fret +${detail.hausseFret} %` : ''}
                </div>
                <p className="mt-1 text-[12.5px] text-ink-2">{detail.mesure}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {detail.url && (
                  <a href={detail.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">
                    {detail.source} <ExternalLink size={11} />
                  </a>
                )}
                <button onClick={() => setChoisi(null)} aria-label="Fermer" className="rounded-md p-1 text-faint hover:bg-line-soft">
                  <X size={13} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* ---------- prévision ---------- */}
      <AnimatePresence>
        {r && (
          <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="space-y-4">
            <div className="card flex flex-wrap items-start justify-between gap-6 p-7">
              <div className="max-w-[820px]">
                <div className="flex items-center gap-2">
                  <span className="eyebrow">Prévision des 12 prochains mois</span>
                  <OriginBadge o={pv.locale ? 'SIM' : 'LLM'} />
                </div>
                <p className="mt-2 text-[14.5px] leading-[1.7] text-ink-2">
                  <Cite t={pv.partiel || r.synthese} douteux={douteux} onH={setChoisi} />
                </p>
                {pv.erreur && <p className="mt-2 text-[12px] text-[#8A5A00]">Modèle indisponible ({pv.erreur}) : prévision de base affichée.</p>}
                <ol className="mt-5 grid gap-3 border-t border-line-soft pt-4 sm:grid-cols-3">
                  {[
                    { n: '1', t: 'Le passé, compté par le code', d: 'Épisodes réels sourcés depuis 2020 → fréquence par an → probabilité de base sur 12 mois = 1 − e^(−fréquence).', o: 'HIST' as const },
                    {
                      n: '2',
                      t: pv.locale ? 'Sans modèle : la base seule' : 'Le modèle ajuste et justifie',
                      d: pv.locale
                        ? 'Hors ligne, la prévision reprend la base historique et la saisonnalité, sans ajustement.'
                        : 'Il part de la base, tient compte de la saisonnalité, du change et du dossier ; tout écart de plus de 15 points doit être justifié et cité [H#].',
                      o: (pv.locale ? 'SIM' : 'LLM') as 'SIM' | 'LLM',
                    },
                    { n: '3', t: 'Contrôlé, puis proposé', d: 'Chaque chiffre est recherché dans les sources. La recotation de la matrice reste un choix : le dossier n’est jamais modifié.', o: 'C' as const },
                  ].map((x) => (
                    <li key={x.n}>
                      <div className="flex items-center gap-2">
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-[10.5px] font-semibold text-white">{x.n}</span>
                        <span className="text-[12.5px] font-semibold text-ink">{x.t}</span>
                        <OriginBadge o={x.o} />
                      </div>
                      <p className="mt-1 text-[12px] leading-relaxed text-muted">{x.d}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button
                  onClick={appliquer}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-[9px] px-3.5 text-[12.5px] font-semibold transition-colors ${applique ? 'bg-accent-soft text-accent-ink' : 'bg-ink text-white hover:bg-ink-2'}`}
                >
                  {applique ? <Check size={14} /> : null}
                  {applique ? (applique.changes.length ? `${applique.changes.length} risque${applique.changes.length > 1 ? 's' : ''} recoté${applique.changes.length > 1 ? 's' : ''}` : 'Cotations confirmées') : 'Recoter la matrice des risques'}
                </button>
                {applique ? (
                  <div className="flex max-w-[260px] flex-col items-end gap-1 text-right">
                    <span className="text-[11.5px] text-muted">
                      {applique.changes.length
                        ? `${applique.changes.join(', ')} : probabilité recotée d’après la prévision.`
                        : `La prévision confirme les probabilités du dossier pour les ${applique.total} risques du registre.`}
                    </span>
                    <button onClick={() => setTab('disruption')} className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">
                      Voir la matrice <ArrowRight size={12} />
                    </button>
                  </div>
                ) : (
                  <span className="max-w-[240px] text-right text-[11px] text-faint">Probabilité &lt; 20 % : faible · 20–50 % : moyenne · ≥ 50 % : élevée. Le dossier reste intact.</span>
                )}
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {r.previsions
                .slice()
                .sort((a, b) => b.probabilite - a.probabilite)
                .map((p) => (
                  <CartePrevision key={p.groupe} p={p} base={st.groupes.find((g) => g.id === p.groupe)!.p12} douteux={douteux} onH={setChoisi} />
                ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ---------- statistiques et change ---------- */}
      <motion.div {...enter(2)} className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="card p-7">
          <div className="flex items-baseline justify-between">
            <h3 className="eyebrow">Fréquences observées</h3>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
              calcul sur {num(st.periode.annees, 1)} ans <OriginBadge o="SIM" />
            </span>
          </div>
          <table className="mt-3 w-full text-[12.5px] tnum">
            <thead>
              <tr className="text-[10.5px] text-faint">
                <th className="py-1 text-left font-normal">Groupe</th>
                <th className="py-1 text-right font-normal">Épisodes</th>
                <th className="py-1 text-right font-normal">Par an</th>
                <th className="py-1 text-right font-normal">Base 12 mois</th>
                <th className="py-1 text-right font-normal">Durée méd. · max</th>
              </tr>
            </thead>
            <tbody>
              {st.groupes.map((g) => (
                <tr key={g.id} className="border-t border-line-soft">
                  <td className="py-2 pr-2">
                    <span className="font-semibold text-ink">{GROUPES.find((x) => x.id === g.id)!.registre ? g.id : '—'}</span>{' '}
                    <span className="text-muted">{GROUPES.find((x) => x.id === g.id)!.titre}</span>
                  </td>
                  <td className="py-2 text-right text-ink-2">{g.n}</td>
                  <td className="py-2 text-right text-ink-2">{num(g.frequence, 2)}</td>
                  <td className={`py-2 text-right font-semibold ${g.p12 >= 0.5 ? 'text-alert' : 'text-ink'}`}>{pct(g.p12)}</td>
                  <td className="py-2 text-right text-ink-2">{g.dureeMediane != null ? `${int(g.dureeMediane)} · ${int(g.dureeMax!)} j` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
            Base 12 mois = 1 − e<sup>−fréquence</sup> (loi de Poisson). Historique sourcé mais non exhaustif : les risques sans épisode recensé (R7, R12) restent à 0 % tant qu’aucune
            donnée n’est ajoutée. Le change est traité à part, ci-contre.
          </p>
        </section>
        <section className="card p-7">
          <Change />
        </section>
      </motion.div>
    </div>
  )
}
