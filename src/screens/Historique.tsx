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
  enCoursEv,
  groupeDe,
  lireImport,
  statChange,
  statistiques,
  type Devise,
  type Evenement,
  type StatGroupe,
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
const NIVEAU_FOND = ['#F1F3F6', '#F6E3DF', '#ECB8AE', '#B42318']

/** Noms courts des événements sourcés, lisibles sur la frise (repli : début du titre). */
const NOM_EV: Record<string, string> = {
  H01: 'Wuhan confiné',
  H02: 'Ever Given',
  H03: 'Émeutes',
  H04: 'Cyberattaque Transnet',
  H05: 'Shanghai confiné',
  H06: 'Crue KZN',
  H07: 'Grève',
  H08: 'Licences Inde',
  H09: 'Congestion Durban',
  H10: 'Mer Rouge',
  H11: 'Frontière Mozambique',
  H12: 'Yantian fermé',
  H13: 'Cyclone Tauktae',
  H14: 'Typhon In-Fa',
  H15: 'Ningbo fermé',
  H16: 'Fret à 10 000 $',
  H17: 'Rançongiciel JNPT',
  H18: 'Typhon Muifa',
  H19: 'Grève camionneurs',
  H20: 'MSC Aries saisi',
  H21: 'Singapour saturé',
  H22: 'Typhon Bebinca',
  H23: 'Brouillage Ormuz',
  H24: 'Navires coulés',
}
export const nomEv = (e: Evenement) => NOM_EV[e.id] ?? (e.titre.split(/[:(]/)[0].trim().slice(0, 22) || e.id)

// ---------------------------------------------------------------------------
// Frise : passé réel et 12 mois de prévision sur le même axe
// ---------------------------------------------------------------------------

function Frise({ evs, profils, choisi, onChoisir }: { evs: Evenement[]; profils: Record<string, number[]> | null; choisi: string | null; onChoisir: (id: string) => void }) {
  const [survol, setSurvol] = useState<{ e: Evenement; x: number; y: number } | null>(null)
  const mois = douzeMois()
  const t0 = Date.UTC(2020, 0, 1)
  const finPrev = Date.UTC(Number(mois[11].slice(0, 4)), Number(mois[11].slice(5)), 1)
  const W = 1180
  const G = 118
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
                {g.court}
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
                const ligne = evs.filter((e) => groupeDe(e) === g.id).sort((u, v) => u.debut.localeCompare(v.debut))
                return ligne
                .map((e, k) => {
                  const a = x(ms(e.debut))
                  const b = e.fin ? x(ms(e.fin)) : enCoursEv(e) ? x(debutPrev) - 2 : a
                  const on = choisi === e.id
                  // Étiquette masquée si elle chevauche la précédente (le survol la montre).
                  const lx = a + Math.max(7, b - a) + 4
                  const nom = nomEv(e)
                  // Étiquette affichée seulement si elle ne chevauche ni la précédente ni la crise suivante.
                  // Prochaine crise qui commence après la fin de celle-ci (une crise incluse dans une longue barre ne gêne pas).
                  const suivante = ligne.slice(k + 1).find((u) => x(ms(u.debut)) > b)
                  const finTexte = lx + nom.length * 5.6
                  const label = lx > finLabel + 4 && (!suivante || finTexte < x(ms(suivante.debut)) - 4)
                  if (label) finLabel = finTexte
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
                        strokeDasharray={enCoursEv(e) ? '3 2' : undefined}
                      />
                      {label && (
                        <text x={Math.min(lx, W - 8 - nom.length * 5.6)} y={y + LANE / 2 + 4} fontSize="10.5" fill="#3A4759" fontFamily="Inter" fontWeight="600">
                          {nom}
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
          <div className="font-semibold text-ink">{survol.e.titre}</div>
          <div className="mt-0.5 text-muted">
            {dateFr(survol.e.debut)} → {survol.e.fin ? dateFr(survol.e.fin) : enCoursEv(survol.e) ? 'fin non vérifiée' : 'fin non communiquée'}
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

const DEVISE: Record<Devise, string> = { inr: 'à la roupie', zar: 'au rand', cny: 'au yuan', usd: 'au dollar' }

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
        <div className="max-w-[760px]">
          <div className="eyebrow">Le change de l’euro (risque R7)</div>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">
            Depuis {CHANGE[0].mois.slice(0, 4)}, l’euro n’a perdu plus de 5 % face {DEVISE[d]} en trois mois que{' '}
            <span className="font-semibold text-ink">
              {st.baissesFortes} fois sur {st.fenetres}
            </span>{' '}
            périodes ; la pire baisse a été de <span className="font-semibold text-alert">−{num(st.baisses3m.max, 1)} %</span> (fin {moisCourt(st.baisses3m.mois)}).{' '}
            {st.baissesFortes / st.fenetres < 0.05 ? 'Une forte baisse reste rare : c’est le signal à surveiller pour les prix du 3PL en roupies.' : 'Les fortes baisses ne sont pas rares : à surveiller de près.'}
          </p>
          <p className="mt-1 text-[11.5px] text-faint">Moyennes mensuelles de la BCE, {CHANGE[0].mois} → {CHANGE[CHANGE.length - 1].mois}</p>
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
// Verdict d'un risque : la conclusion en langage simple
// ---------------------------------------------------------------------------

/** Probabilité sur 12 mois → mot simple. */
const verdict = (p: number, n: number) =>
  n === 0 && p <= 0
    ? { mot: 'Pas de précédent', ton: 'text-faint', fond: 'bg-line-soft' }
    : p >= 0.5
      ? { mot: 'Probable', ton: 'text-alert', fond: 'bg-alert' }
      : p >= 0.2
        ? { mot: 'Possible', ton: 'text-[#9A5B00]', fond: 'bg-[#D98E04]' }
        : { mot: 'Peu probable', ton: 'text-accent-ink', fond: 'bg-accent' }

/** « environ 5 chances sur 10 », « environ 1 chance sur 8 ». */
const chances = (p: number) => (p <= 0 ? 'aucune chance estimable' : p >= 0.45 ? `environ ${Math.round(p * 10)} chances sur 10` : `environ 1 chance sur ${Math.round(1 / p)}`)
const fois = (n: number) => (n === 0 ? 'jamais' : n === 1 ? 'une fois' : `${n} fois`)
const moisAn = (d: string) => `${MOIS_FR[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`

function CarteVerdict({
  g,
  ia,
  douteux,
  onEv,
  i,
}: {
  g: StatGroupe
  ia: PrevisionGroupe | null
  douteux: Set<string>
  onEv: (id: string) => void
  i: number
}) {
  const def = GROUPES.find((x) => x.id === g.id)!
  const p = ia ? ia.probabilite : g.p12
  const v = verdict(p, g.n)
  const reg = B.risques.find((x) => x.id === g.id)
  const ecart = ia ? ia.probabilite - g.p12 : 0
  return (
    <motion.article {...enter(i)} className="card flex flex-col p-5">
      <div className="flex items-center gap-2">
        <span className="shrink-0 whitespace-nowrap rounded-[6px] bg-ink px-1.5 py-[2px] text-[10.5px] font-semibold text-white">{def.registre ? g.id : 'Hors registre'}</span>
        <span className="truncate text-[12.5px] font-semibold text-ink">{def.titre}</span>
      </div>

      <div className="mt-4 flex items-center gap-2.5">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${v.fond}`} />
        <span className={`font-display text-[26px] font-semibold leading-none tracking-[-0.02em] ${v.ton}`}>{v.mot}</span>
        {(g.n > 0 || ia) && <span className="ml-auto text-[13px] font-semibold text-ink-2 tnum">{pct(p)}</span>}
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
        {g.n === 0 ? (
          ia ? (
            <>Aucune crise de ce type depuis 2020 : l’estimation vient de l’IA (saison, change, dossier), pas du passé.</>
          ) : (
            <>Aucune crise de ce type depuis 2020 : le passé ne permet pas de conclure. Ajoutez vos données si l’équipe en a.</>
          )
        ) : (
          <>
            Arrivé <span className="font-semibold text-ink">{fois(g.n)}</span> depuis 2020, soit <span className="font-semibold text-ink">{chances(p)}</span> que cela se reproduise
            dans les 12 prochains mois.
          </>
        )}
      </p>

      {g.dernier && (
        <button onClick={() => onEv(g.dernier!.id)} className="mt-3 flex items-baseline gap-1.5 text-left text-[12px] text-muted hover:text-ink">
          <span className="shrink-0">Dernière fois :</span>
          <span className="font-medium text-ink-2 underline decoration-line underline-offset-2">
            {nomEv(g.dernier)}, {moisAn(g.dernier.debut)}
            {g.dernier.duree != null ? `, ${g.dernier.duree} jours` : ''}
          </span>
        </button>
      )}

      {ia && (
        <div className="mt-4 rounded-[10px] bg-[#FBFBFC] p-3 ring-1 ring-line">
          <div className="flex items-center gap-1.5 text-[11.5px]">
            <span className="whitespace-nowrap font-semibold text-ink">Avis de l’IA</span>
            <OriginBadge o="LLM" />
            <span
              title={`Le passé seul donnait ${pct(g.p12)}`}
              className={`ml-auto inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-medium tnum ${Math.abs(ecart) < 0.02 ? 'text-muted' : ecart > 0 ? 'text-alert' : 'text-accent-ink'}`}
            >
              {Math.abs(ecart) < 0.02 ? <Minus size={12} /> : ecart > 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
              {Math.abs(ecart) < 0.02 ? 'confirme' : ecart > 0 ? `relève (passé ${pct(g.p12)})` : `abaisse (passé ${pct(g.p12)})`}
            </span>
          </div>
          {ia.justification && (
            <p className="mt-1.5 line-clamp-4 text-[12px] leading-relaxed text-ink-2">
              <Cite t={ia.justification} douteux={douteux} onH={onEv} />
            </p>
          )}
          {ia.mois_critiques.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px]">
              <span className="text-muted">Mois à surveiller :</span>
              {ia.mois_critiques.map((m) => (
                <span key={m} className="rounded-[5px] bg-alert-soft px-1.5 py-[1px] font-medium text-alert">
                  {moisCourt(m)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {reg && (
        <div className="mt-auto pt-3 text-[11px] text-faint">
          Dans la matrice du dossier : probabilité {reg.probabilite.toLowerCase()}, impact {reg.impact.toLowerCase()}
        </div>
      )}
    </motion.article>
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

  const parGroupe = (id: string) => r?.previsions.find((x) => x.groupe === id) ?? null
  const tries = [...st.groupes].sort((a, b) => (parGroupe(b.id)?.probabilite ?? b.p12) - (parGroupe(a.id)?.probabilite ?? a.p12))
  const voirEv = (id: string) => {
    setChoisi(id)
    setTimeout(() => document.getElementById('frise')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
  }
  const exemple = st.groupes.find((g) => g.id === 'R1')!
  const etapeGuide = applique ? 3 : r ? 2 : 1

  return (
    <div className="space-y-6">
      {/* ---------- guide en trois étapes ---------- */}
      <motion.section {...enter(0)} className="card overflow-hidden">
        <div className="px-7 pb-5 pt-6">
          <div className="eyebrow">Historique</div>
          <h2 className="mt-1 font-display text-[24px] font-semibold tracking-[-0.02em] text-ink">Ces crises peuvent-elles nous arriver cette année ?</h2>
          <p className="mt-2 max-w-[760px] text-[13.5px] leading-relaxed text-muted">
            On part de crises réelles survenues depuis 2020 sur nos routes, chacune avec sa source. On en déduit, pour chaque risque, la chance qu’il se reproduise dans les 12
            prochains mois. L’IA peut ensuite affiner ce verdict avec la saison, le change et le dossier.
          </p>
        </div>
        <ol className="grid border-t border-line md:grid-cols-3">
          {[
            {
              n: 1,
              t: 'Le passé',
              d: `${EVENEMENTS_SOURCES.length} crises réelles sourcées${pv.imports.length ? ` et ${pv.imports.length} ajoutées par l’équipe` : ''}, déjà intégrées : rien à saisir.`,
              action: null,
            },
            {
              n: 2,
              t: 'L’avis de l’IA',
              d: r ? `Fait en ${num(pv.duree / 1000, 1)} s${pv.chiffres.length ? `, ${pv.chiffres.filter((c) => c.ok).length}/${pv.chiffres.length} chiffres vérifiés` : ''}.` : 'Elle ajuste chaque verdict et dit quels mois surveiller.',
              action: (
                <button
                  onClick={() => (setApplique(null), pv.prevoir(leviers))}
                  disabled={enCours}
                  className="mt-3 inline-flex h-9 items-center gap-2 rounded-[9px] bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-ink disabled:bg-accent/70"
                >
                  {enCours ? <Loader2 size={14} className="animate-spin" /> : null}
                  {enCours ? (pv.etape === 'calcul' ? 'Comptage…' : pv.etape === 'modele' ? 'L’IA réfléchit…' : 'Vérification…') : r ? 'Redemander' : 'Demander l’avis de l’IA'}
                </button>
              ),
            },
            {
              n: 3,
              t: 'Reporter dans la matrice',
              d: applique
                ? applique.changes.length
                  ? `${applique.changes.join(', ')} recoté${applique.changes.length > 1 ? 's' : ''} dans la matrice de la salle de crise.`
                  : 'L’IA confirme les probabilités du dossier : rien à changer.'
                : 'Met à jour la probabilité des risques dans la salle de crise. Le dossier n’est jamais modifié.',
              action: applique ? (
                <button onClick={() => setTab('disruption')} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-line px-3.5 text-[13px] font-semibold text-ink-2 hover:border-faint hover:text-ink">
                  Ouvrir la salle de crise <ArrowRight size={13} />
                </button>
              ) : (
                <button
                  onClick={appliquer}
                  disabled={!r}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-ink px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-ink-2 disabled:bg-track disabled:text-faint"
                >
                  <Check size={14} /> Reporter
                </button>
              ),
            },
          ].map((x) => {
            const fait = etapeGuide > x.n || (x.n === 1 && true)
            const actif = etapeGuide === x.n
            return (
              <li key={x.n} className={`border-line px-7 py-5 md:border-r md:last:border-r-0 ${actif ? 'bg-accent-soft/40' : ''}`}>
                <div className="flex items-center gap-2">
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full text-[11.5px] font-semibold ${fait && !actif ? 'bg-accent text-white' : actif ? 'bg-ink text-white' : 'bg-line-soft text-faint'}`}
                  >
                    {fait && !actif ? <Check size={12} /> : x.n}
                  </span>
                  <span className="text-[14px] font-semibold text-ink">{x.t}</span>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{x.d}</p>
                {x.action}
              </li>
            )
          })}
        </ol>
        {pv.erreur && <p className="border-t border-line px-7 py-2.5 text-[12px] text-[#8A5A00]">IA indisponible ({pv.erreur}) : les verdicts restent ceux du passé.</p>}
      </motion.section>


      {/* ---------- provenance ---------- */}
      <motion.section {...enter(1)} className="card overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-7 pt-6">
          <h3 className="eyebrow">D’où viennent ces données ?</h3>
          <span className="text-[11.5px] text-muted">Rien n’est saisi à la main ni inventé : chaque ligne a sa source publique.</span>
        </div>
        <div className="grid gap-6 px-7 pb-6 pt-4 lg:grid-cols-3">
          <div>
            <div className="text-[13px] font-semibold text-ink">Les données</div>
            <ul className="mt-2 space-y-2.5 text-[12.5px] leading-relaxed text-ink-2">
              <li>
                <span className="font-semibold text-ink tnum">{EVENEMENTS_SOURCES.length} crises réelles</span>, 2020 → 2026, chacune avec dates, durée et lien vers la source (Maersk,
                Daily Maverick, Al Jazeera, S&P Global, Bloomberg, Drewry, MSC…). <OriginBadge o="HIST" />
              </li>
              <li>
                <span className="font-semibold text-ink tnum">{CHANGE.length} mois de change</span> euro / roupie, rand, yuan, dollar :{' '}
                <a href="https://data.ecb.europa.eu/" target="_blank" rel="noreferrer" className="text-accent hover:underline">
                  série officielle de la BCE
                </a>
                , mise à jour par script.
              </li>
              <li>
                <span className="font-semibold text-ink tnum">{SAISONS.length} repères saisonniers</span> : nouvel an chinois, mousson (service météo indien), saison des cyclones
                (Météo-France La Réunion).
              </li>
              {pv.imports.length > 0 && (
                <li>
                  <span className="font-semibold text-ink tnum">{pv.imports.length} lignes ajoutées par l’équipe</span>, en gris sur la frise. <OriginBadge o="C" />
                </li>
              )}
            </ul>
          </div>
          <div>
            <div className="text-[13px] font-semibold text-ink">Comment elles ont été construites</div>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[12.5px] leading-relaxed text-ink-2 marker:text-faint">
              <li>Seulement des faits publics et datés, vérifiables par un lien.</li>
              <li>Seulement ce qui touche nos routes ou nos sites : départ de Chine, Singapour et Malacca, Ormuz, Suez et mer Rouge, Durban et son corridor, l’Inde.</li>
              <li>Durées et attentes reprises telles que la source les donne ; une fin non vérifiée reste marquée comme telle.</li>
              <li>Le calcul (fréquence, chance sur 12 mois) est fait par le code, jamais par l’IA ; l’IA ne fait que commenter et ajuster, en citant.</li>
            </ul>
          </div>
          <div>
            <div className="text-[13px] font-semibold text-ink">Ce qu’elles ne disent pas</div>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[12.5px] leading-relaxed text-ink-2 marker:text-faint">
              <li>
                <span className="font-medium text-ink">Période courte</span> : {num(st.periode.annees, 1)} ans. Un risque rare peut ne pas y apparaître.
              </li>
              <li>
                <span className="font-medium text-ink">Crises médiatisées seulement</span> : les petits incidents ne laissent pas de trace publique, le risque réel est donc plutôt
                sous-estimé.
              </li>
              <li>
                <span className="font-medium text-ink">Durban mieux documenté</span> que les autres ports : il peut paraître plus risqué en partie pour cette raison.
              </li>
              <li>
                <span className="font-medium text-ink">Sans épisode, on ne conclut pas</span> :{' '}
                {st.groupes.filter((g) => g.n === 0).length
                  ? `${st.groupes.filter((g) => g.n === 0).map((g) => GROUPES.find((x) => x.id === g.id)!.titre).join(', ')} : verdict « Pas de précédent ».`
                  : 'chaque risque suivi a au moins un épisode ; ceux qui en ont un seul restent fragiles.'}
              </li>
            </ul>
            <p className="mt-2 text-[11.5px] text-faint">Pour réduire ces biais : importer les incidents internes de l’équipe (CSV, en bas de page).</p>
          </div>
        </div>
      </motion.section>

      {/* ---------- verdicts ---------- */}
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3 px-1">
          <h3 className="eyebrow">Le verdict, risque par risque</h3>
          <span className="flex items-center gap-3 text-[11.5px] text-muted">
            {[
              ['bg-alert', 'Probable', 'plus d’une chance sur deux'],
              ['bg-[#D98E04]', 'Possible', 'de 1 sur 5 à 1 sur 2'],
              ['bg-accent', 'Peu probable', 'moins de 1 sur 5'],
            ].map(([c, m, d]) => (
              <span key={m} className="inline-flex items-center gap-1.5" title={d}>
                <span className={`h-2 w-2 rounded-full ${c}`} /> {m}
              </span>
            ))}
          </span>
        </div>
        {r && (pv.partiel || r.synthese) && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card mb-4 flex gap-3 p-5">
            <span className="mt-0.5 shrink-0">
              <OriginBadge o={pv.locale ? 'SIM' : 'LLM'} />
            </span>
            <p className="text-[13.5px] leading-[1.7] text-ink-2">
              <span className="font-semibold text-ink">En résumé · </span>
              <Cite t={pv.partiel || r.synthese} douteux={douteux} onH={voirEv} />
            </p>
          </motion.div>
        )}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {tries.map((g, k) => (
            <CarteVerdict key={g.id} g={g} ia={parGroupe(g.id)} douteux={douteux} onEv={voirEv} i={k} />
          ))}
        </div>
      </section>

      {/* ---------- frise ---------- */}
      <motion.section {...enter(2)} id="frise" className="card scroll-mt-24 p-7">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="eyebrow">Les crises réelles depuis 2020{r ? ', et les mois à surveiller' : ''}</h3>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-5 rounded-[3px] bg-ink/80" /> crise réelle (durée)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="8" height="12" aria-hidden>
                <path d="M4,0 l4,6 l-4,6 l-4,-6z" fill="#647082" />
              </svg>
              nouvel an chinois
            </span>
            {r && (
              <span className="inline-flex items-center gap-1">
                vigilance prévue
                {NIVEAU_FOND.map((c, k) => (
                  <span key={k} className="h-2.5 w-3.5 rounded-[2px]" style={{ background: c }} />
                ))}
              </span>
            )}
          </div>
        </div>
        <p className="mb-3 text-[12px] text-muted">Cliquez sur une crise pour voir ce qui s’est passé et ce qu’elle nous apprend.</p>
        <Frise evs={evs} profils={profils} choisi={choisi} onChoisir={setChoisi} />
        <AnimatePresence>
          {detail && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-4 grid gap-4 rounded-[12px] bg-[#FBFBFC] p-5 ring-1 ring-line md:grid-cols-[1.2fr_1fr]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold text-ink">{detail.titre}</span>
                  <OriginBadge o={detail.importe ? 'C' : 'HIST'} />
                </div>
                <div className="mt-1 text-[12.5px] text-muted">
                  {detail.lieu} · {dateFr(detail.debut)} → {detail.fin ? dateFr(detail.fin) : enCoursEv(detail) ? 'fin non vérifiée' : 'fin non communiquée'}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    detail.duree != null ? ['Durée', `${detail.duree} jours`] : null,
                    detail.retard != null ? ['Attente au port', `jusqu’à ${detail.retard} j`] : null,
                    detail.hausseFret != null ? ['Fret', `+${detail.hausseFret} %`] : null,
                  ]
                    .filter((x): x is string[] => !!x)
                    .map(([k, v]) => (
                      <span key={k} className="rounded-[8px] border border-line bg-white px-2.5 py-1.5 text-[12px]">
                        <span className="text-muted">{k} </span>
                        <span className="font-semibold text-ink tnum">{v}</span>
                      </span>
                    ))}
                </div>
                <p className="mt-3 text-[12.5px] leading-relaxed text-ink-2">{detail.mesure}.</p>
              </div>
              <div className="min-w-0 border-t border-line pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                <div className="eyebrow !text-[10px]">Ce qu’elle nous apprend</div>
                {(() => {
                  const reg = B.risques.find((x) => x.id === detail.risque)
                  const grp = GROUPES.find((x) => x.id === groupeDe(detail))
                  return (
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-2">
                      {reg ? (
                        <>
                          C’est le risque <span className="font-semibold text-ink">{reg.id}</span> de notre registre ({reg.titre.toLowerCase()}). La parade prévue : {reg.parade_dossier.toLowerCase()}.
                        </>
                      ) : (
                        <>Hors du registre du dossier ({grp?.titre.toLowerCase() ?? 'autre'}) : un risque à garder en tête pour la production ou les pays desservis.</>
                      )}
                    </p>
                  )
                })()}
                <div className="mt-3 flex items-center gap-3">
                  {detail.url && (
                    <a href={detail.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">
                      Source : {detail.source} <ExternalLink size={11} />
                    </a>
                  )}
                  <button onClick={() => setChoisi(null)} className="ml-auto text-[12px] text-muted hover:text-ink">
                    Fermer
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* ---------- change ---------- */}
      <motion.section {...enter(3)} className="card p-7">
        <Change />
      </motion.section>

      {/* ---------- méthode et données ---------- */}
      <details className="card group p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between px-7 py-4 text-[13px] font-semibold text-ink-2 hover:text-ink">
          <span>Méthode, chiffres détaillés et données de l’équipe</span>
          <ArrowDownRight size={15} className="transition-transform duration-200 group-open:rotate-[-45deg]" />
        </summary>
        <div className="grid gap-8 border-t border-line px-7 py-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h4 className="eyebrow">Comment on passe du passé à une chance sur 12 mois</h4>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
              Exemple avec Durban : {fois(exemple.n)} en {num(exemple.annees, 1)} ans, soit {num(exemple.frequence, 2)} crise par an en moyenne. Si les crises arrivent au hasard à ce
              rythme, la chance d’en connaître au moins une dans l’année vaut 1 − e<sup>−{num(exemple.frequence, 2)}</sup> ≈ {pct(exemple.p12)} (loi de Poisson). L’IA part de ce chiffre ;
              tout écart de plus de 15 points doit être justifié et cité.
            </p>
            <table className="mt-4 w-full text-[12.5px] tnum">
              <thead>
                <tr className="text-[10.5px] text-faint">
                  <th className="py-1 text-left font-normal">Risque</th>
                  <th className="py-1 text-right font-normal">Crises</th>
                  <th className="py-1 text-right font-normal">Par an</th>
                  <th className="py-1 text-right font-normal">Chance sur 12 mois</th>
                  <th className="py-1 text-right font-normal">Durée médiane · max</th>
                </tr>
              </thead>
              <tbody>
                {st.groupes.map((g) => (
                  <tr key={g.id} className="border-t border-line-soft">
                    <td className="py-2 pr-2 text-ink-2">{GROUPES.find((x) => x.id === g.id)!.titre}</td>
                    <td className="py-2 text-right text-ink-2">{g.n}</td>
                    <td className="py-2 text-right text-ink-2">{num(g.frequence, 2)}</td>
                    <td className="py-2 text-right font-semibold text-ink">{pct(g.p12)}</td>
                    <td className="py-2 text-right text-ink-2">{g.dureeMediane != null ? `${int(g.dureeMediane)} · ${int(g.dureeMax!)} j` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
              Historique sourcé mais non exhaustif : sans épisode recensé, on ne conclut pas ; avec un seul épisode, le chiffre reste fragile. Seuils du verdict : moins de 20 % peu probable, 20 à 50 % possible, 50 % et plus
              probable ; ce sont aussi les niveaux reportés dans la matrice.
            </p>
          </div>
          <div>
            <h4 className="eyebrow">Ajouter vos propres crises</h4>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
              L’équipe peut compléter l’historique avec un fichier CSV (une ligne par crise : dates, risque, lieu, durée, source). Les lignes ajoutées apparaissent en gris sur la frise
              et comptent dans les verdicts.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                onClick={() => fichier.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => (e.preventDefault(), e.dataTransfer.files[0] && importer(e.dataTransfer.files[0]))}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-dashed border-faint px-3.5 text-[12.5px] font-medium text-ink-2 hover:border-accent hover:text-accent-ink"
              >
                <FileUp size={14} /> Importer un CSV
              </button>
              <a href={modeleCsv} download="modele_historique.csv" className="text-[12.5px] text-accent hover:underline">
                Télécharger le modèle
              </a>
              {pv.imports.length > 0 && (
                <button onClick={() => (ecrireImport([]), pv.setImports([]), setMsg('Import retiré.'))} className="text-[12.5px] text-muted hover:text-ink">
                  Retirer les {pv.imports.length} lignes importées
                </button>
              )}
              <input ref={fichier} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && importer(e.target.files[0])} />
            </div>
            {msg && (
              <div className="mt-3 flex items-center justify-between rounded-[9px] bg-accent-soft px-3 py-2 text-[12px] text-accent-ink">
                {msg}
                <button onClick={() => setMsg(null)} aria-label="Fermer">
                  <X size={13} />
                </button>
              </div>
            )}
            <p className="mt-4 text-[11.5px] text-faint">
              Sources : {EVENEMENTS_SOURCES.length} événements avec lien, {CHANGE.length} mois de change BCE, {SAISONS.length} repères saisonniers (nouvel an chinois, mousson, cyclones).
            </p>
          </div>
        </div>
      </details>
    </div>
  )
}
