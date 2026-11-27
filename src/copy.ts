/**
 * Textes du copilote : gabarits remplis par le moteur. Aucun texte libre généré.
 */
import { type Budget, type Leviers, type ScenarioId, B, scenarioBudget, seuilMer, statutMerAfrique } from './engine'
import { meur, pct, num } from './format'

export function lectureBudget(b: Budget, l: Leviers): string {
  const sous = b.marge <= 0
  const pos = sous
    ? `Le budget reste ${num(Math.abs(b.marge))} M€ sous le plafond de ${num(b.plafond, 0)} M€.`
    : `Le budget dépasse le plafond de ${num(b.marge)} M€.`
  const af = statutMerAfrique(l.merAfrique, l)
  const seuil = seuilMer(l)
  const afTxt =
    af === 'alerte'
      ? seuil >= 1
        ? `Avec ces hypothèses, les gateways coûtent plus que les envois actuels quelle que soit la part par mer (${meur(b.afrique.apres)} contre ${meur(b.afrique.avant)}).`
        : `À ${pct(l.merAfrique)} par mer, l'Afrique passe sous le seuil de ${pct(seuil)} : les gateways coûtent plus que les envois actuels (${meur(b.afrique.apres)} contre ${meur(b.afrique.avant)}).`
      : `À ${pct(l.merAfrique)} par mer, l'Afrique coûte ${meur(b.afrique.apres)}, soit ${num(Math.abs(b.afrique.delta))} M€ de ${b.afrique.delta <= 0 ? 'moins' : 'plus'} qu'aujourd'hui.`
  const inTxt = `L'Inde économise ${meur(-b.inde.delta)} avec ${pct(l.merInde)} par mer et ${num(l.surfaceM2, 0)} m² à Bhiwandi.`
  return `${afTxt} ${inTxt} ${pos}`
}

export function titreEnsemble(id: ScenarioId): string {
  const m = scenarioBudget(id).total - B.budget_scenarios.plafond
  if (id === 'central') return m <= 0 ? 'Le budget tient sous le plafond' : `Le plafond est dépassé de ${num(m)} M€`
  const nom = id === 'favorable' ? 'favorable' : 'stress'
  return m <= 0 ? `Scénario ${nom} : ${num(-m)} M€ sous le plafond` : `Scénario ${nom} : plafond dépassé de ${num(m)} M€`
}
