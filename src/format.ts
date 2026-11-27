/** Formats français : virgule décimale, espace fine insécable pour les milliers. */

const cache = new Map<string, Intl.NumberFormat>()
function nf(min: number, max: number, signed = false) {
  const k = `${min}-${max}-${signed}`
  let f = cache.get(k)
  if (!f) {
    f = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      signDisplay: signed ? 'exceptZero' : 'auto',
    })
    cache.set(k, f)
  }
  return f
}

/** Remplace le tiret du signe par un vrai signe moins typographique. */
const minus = (s: string) => s.replace('-', '−')

/** Arrondi au plus proche, demi vers l'extérieur, robuste aux erreurs binaires (−0,335 → −0,34). */
export const round = (v: number, d = 2) => {
  const f = 10 ** d
  return (Math.sign(v) * Math.round(Math.abs(v) * f + 1e-7)) / f
}

export const num = (v: number, d = 2) => minus(nf(d, d).format(round(v, d)))
export const signed = (v: number, d = 2) => minus(nf(d, d, true).format(round(v, d) || 0))
export const meur = (v: number, d = 2) => `${num(v, d)} M€`
export const meurSigned = (v: number, d = 2) => `${signed(v, d)} M€`
export const pct = (v: number, d = 0) => `${num(v * 100, d)} %`
export const pctSigned = (v: number, d = 0) => `${signed(v * 100, d)} %`
export const int = (v: number) => nf(0, 0).format(Math.round(v))
export const tonnes = (v: number) => `${int(v)} t`
export const m2 = (v: number) => `${int(v)} m²`

/** Montant signé lisible : en k€ sous 0,1 M€ (+14 k€), sinon en M€ (+0,23 M€). */
export const montant = (v: number) => (Math.abs(v) < 0.1 ? `${signed(v * 1000, 0)} k€` : `${signed(v)} M€`)
