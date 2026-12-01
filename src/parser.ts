/**
 * Analyseur à mots-clés de la barre de commande (Ctrl/⌘ K). Hors ligne, déterministe.
 *
 * Point d'extension LLM : un analyseur distant pourra remplacer `analyser` s'il renvoie le même
 * objet `Commande` (paramètres JSON uniquement, jamais de texte affiché tel quel).
 */
import type { RiskId, Params } from './disruption'
import type { Tab } from './store'

export type Commande =
  | { type: 'risque'; risk: RiskId; params: Params; lu: string[] }
  | { type: 'aller'; tab: Tab | 'comparer'; label: string }
  | { type: 'action'; action: 'presenter' | 'baseline' | 'enregistrer'; label: string }

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const RISQUES: { risk: RiskId; mots: string[] }[] = [
  { risk: 'R1', mots: ['durban', 'congestion', 'congestionne', 'port bloque', 'afrique du sud', 'johannesburg', 'greve'] },
  { risk: 'R2', mots: ['mer rouge', 'suez', 'bab', 'mandeb', 'houthi', 'red sea', 'canal'] },
  { risk: 'R7', mots: ['change', 'roupie', 'inr', 'devise', 'euro', 'tarif', 'inflation', 'prix'] },
]

const NAV: { mots: string[]; cmd: Commande }[] = [
  { mots: ['ensemble', 'accueil', 'budget', 'synthese'], cmd: { type: 'aller', tab: 'ensemble', label: "Aller à la vue d'ensemble" } },
  { mots: ['carte', 'reseau', 'map', 'scenario', 'levier', 'curseur', 'surface', 'bhiwandi', 'hypothese'], cmd: { type: 'aller', tab: 'carte', label: 'Aller aux scénarios et à la carte' } },
  { mots: ['historique', 'passe', 'prevision', 'prevoir', 'tendance'], cmd: { type: 'aller', tab: 'historique', label: 'Aller à l’historique et aux prévisions' } },
  { mots: ['disruption', 'risque', 'choc', 'crise'], cmd: { type: 'aller', tab: 'disruption', label: 'Aller à Disruption' } },
  { mots: ['compar'], cmd: { type: 'aller', tab: 'comparer', label: 'Comparer les réglages' } },
  { mots: ['present', 'soutenance', 'diapo'], cmd: { type: 'action', action: 'presenter', label: 'Lancer la présentation' } },
  { mots: ['baseline', 'reinitialiser', 'remettre', 'v9', 'dossier'], cmd: { type: 'action', action: 'baseline', label: 'Revenir au dossier' } },
  { mots: ['enregistr', 'sauvegard'], cmd: { type: 'action', action: 'enregistrer', label: 'Enregistrer le réglage actuel' } },
]

/** Extrait les nombres reconnus : semaine de début, durée, jours, pourcentages. */
function nombres(t: string) {
  const out: { debut?: number; duree?: number; jours?: number; pcts: number[] } = { pcts: [] }
  const debut = t.match(/(?:\bs|semaine|sem\.?)\s*(\d{1,2})\b/) ?? t.match(/a partir de (?:la )?(?:semaine )?(\d{1,2})/)
  if (debut) out.debut = Number(debut[1])
  const duree = t.match(/(\d{1,2})\s*(?:semaines|sem\b|sem\.)/) ?? t.match(/pendant\s*(\d{1,2})/)
  if (duree && (!debut || duree.index !== debut.index)) out.duree = Number(duree[1])
  const mois = t.match(/(\d{1,2})\s*mois/)
  if (mois && out.duree == null) out.duree = Math.round(Number(mois[1]) * 4.33)
  const jours = t.match(/(\d{1,2})\s*(?:jours|jour|j\b)/)
  if (jours) out.jours = Number(jours[1])
  for (const m of t.matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*%/g)) out.pcts.push(Number(m[1].replace(',', '.')))
  return out
}

export function analyser(texte: string): Commande | null {
  const t = sansAccents(texte.trim())
  if (!t) return null
  const r = RISQUES.find((x) => x.mots.some((m) => t.includes(m)))
  if (r) {
    const n = nombres(t)
    const params: Params = {}
    const lu: string[] = []
    if (n.debut != null) (params.debut = n.debut), lu.push(`début S${n.debut}`)
    if (n.duree != null) (params.duree = n.duree), lu.push(`${n.duree} semaines`)
    if (r.risk === 'R1' && n.jours != null) (params.retard = n.jours), lu.push(`retard ${n.jours} j`)
    if (r.risk === 'R2' && n.pcts[0] != null) (params.hausse_mer = n.pcts[0]), lu.push(`fret mer +${n.pcts[0]} %`)
    if (r.risk === 'R7') {
      const fx = /(change|roupie|inr|euro|devise)/.test(t)
      const tar = /(tarif|fret|prix|inflation)/.test(t)
      if (n.pcts.length >= 2) {
        params.hausse_fret = n.pcts[0]
        params.baisse_euro = n.pcts[1]
        lu.push(`tarifs +${n.pcts[0]} %`, `euro −${n.pcts[1]} %`)
      } else if (n.pcts.length === 1) {
        if (fx && !tar) (params.baisse_euro = n.pcts[0]), lu.push(`euro −${n.pcts[0]} %`)
        else (params.hausse_fret = n.pcts[0]), lu.push(`tarifs +${n.pcts[0]} %`)
      }
    }
    return { type: 'risque', risk: r.risk, params, lu }
  }
  const nav = NAV.find((x) => x.mots.some((m) => t.includes(m)))
  return nav ? nav.cmd : null
}

/** Exemples proposés dans la barre de commande. */
export const EXEMPLES = [
  'Durban congestionné 6 semaines à partir de S10, retard 12 jours',
  'Mer Rouge fermée 8 semaines S20, fret mer +40 %',
  'Roupie : euro −6 % pendant 12 semaines S1',
]
