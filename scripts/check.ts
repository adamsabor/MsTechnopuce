/**
 * npm run check : vérifie les 10 chiffres clés de reference/check.json contre le moteur.
 */
import check from '../reference/check.json'
import {
  B,
  LEVIERS_V9,
  PRESETS,
  afriqueApres,
  afriqueAvant,
  afriqueEnvoisAn,
  afriqueTonnes,
  budget,
  indeApres,
  indeAvant,
  indeDepartsAn,
  indeGain,
  indeTonnes,
  pointMortMer,
  scenarioBudget,
  scoreSite,
} from '../src/engine'

const L = LEVIERS_V9

const calc: Record<string, number[]> = {
  C1: [afriqueTonnes(), afriqueEnvoisAn()],
  C2: [afriqueAvant(), afriqueApres(L.merAfrique)],
  C3: [indeTonnes(), indeDepartsAn()],
  C4: [indeAvant(), indeApres(L.merInde, L.surfaceM2)],
  C5: [0, 0.4, 0.6, 0.8, 1].map((p) => indeGain(p, L.surfaceM2)),
  C6: [700, 1000, 1400, 1800, 2000].map((m2) => indeGain(L.merInde, m2)),
  C7: [budget(L).total],
  C8: [scenarioBudget('favorable').total, scenarioBudget('stress').total],
  C9: [scoreSite('Bhiwandi'), scoreSite('Pune')],
  C10: [pointMortMer(L)!, pointMortMer(PRESETS.stress)!, B.afrique.part_mer.cible, B.inde.part_mer.cible],
}

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(4))
let ko = 0
console.log('')
for (const c of check.checks) {
  const attendu = Array.isArray(c.attendu) ? c.attendu : [c.attendu]
  const tol = 'tol' in c && typeof c.tol === 'number' ? c.tol : 1e-9
  const obtenu = calc[c.id]
  const ok = !!obtenu && obtenu.length === attendu.length && obtenu.every((v, i) => Math.abs(v - attendu[i]) <= tol + 1e-12)
  if (!ok) ko++
  const mark = ok ? '\x1b[32m  OK \x1b[0m' : '\x1b[31mÉCHEC\x1b[0m'
  console.log(`${mark} ${c.id.padEnd(4)} ${c.label}`)
  console.log(`        attendu ${attendu.map(fmt).join(' / ')}   obtenu ${(obtenu ?? []).map(fmt).join(' / ')}   tol ${tol === 1e-9 ? 'exact' : tol}`)
}
console.log('')
console.log(ko === 0 ? `\x1b[32m10/10 chiffres clés conformes au dossier du 30/11.\x1b[0m` : `\x1b[31m${ko} écart(s).\x1b[0m`)
process.exit(ko === 0 ? 0 : 1)
