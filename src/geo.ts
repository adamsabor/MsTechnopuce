/**
 * Géographie de la carte : coordonnées (données géographiques publiques, pas des chiffres du dossier),
 * routes maritimes par points de passage, et tracés.
 */
import { M7 } from './engine'

export type LonLat = [number, number]

/** Normalise les apostrophes (le modèle écrit « Côte d’Ivoire », le dossier « Côte d'Ivoire »). */
export const norm = (s: string) => s.replace(/[’‘]/g, "'")

// ---------------------------------------------------------------------------
// Sites du réseau
// ---------------------------------------------------------------------------

export type SiteKind = 'usine' | 'port' | 'aeroport' | 'gateway' | 'entrepot'

export interface Site {
  id: string
  name: string
  kind: SiteKind
  at: LonLat
}

export const SITES: Site[] = [
  { id: 'shanghai', name: 'Shanghai', kind: 'usine', at: [121.47, 31.23] },
  { id: 'singapour', name: 'Singapour', kind: 'usine', at: [103.99, 1.36] },
  { id: 'heathrow', name: 'Heathrow', kind: 'aeroport', at: [-0.454, 51.47] },
  { id: 'durban', name: 'Durban', kind: 'port', at: [31.03, -29.87] },
  { id: 'pointe-noire', name: 'Pointe-Noire', kind: 'port', at: [11.86, -4.78] },
  { id: 'nhava-sheva', name: 'Nhava Sheva', kind: 'port', at: [72.95, 18.95] },
  { id: 'bom', name: 'Aéroport de Mumbai', kind: 'aeroport', at: [72.866, 19.09] },
  { id: 'jnb', name: 'Johannesburg', kind: 'gateway', at: [M7.afrique.hubs.JNB.lon, M7.afrique.hubs.JNB.lat] },
  { id: 'bzv', name: 'Brazzaville', kind: 'gateway', at: [M7.afrique.hubs.BZV.lon, M7.afrique.hubs.BZV.lat] },
  { id: 'bhiwandi', name: 'Bhiwandi', kind: 'entrepot', at: [73.048, 19.281] },
]
export const SITE = Object.fromEntries(SITES.map((s) => [s.id, s])) as Record<string, Site>

/** Villes indiennes livrées depuis Bhiwandi. */
export const VILLES_IN: Record<string, LonLat> = {
  Chennai: [80.2707, 13.0827],
  Mumbai: [72.8777, 19.076],
  'New Delhi': [77.209, 28.6139],
  Lucknow: [80.9462, 26.8467],
  Bangalore: [77.5946, 12.9716],
  Hyderabad: [78.4867, 17.385],
  Jaipur: [75.7873, 26.9124],
  Ahmedabad: [72.5714, 23.0225],
  Kolkata: [88.3639, 22.5726],
  Chandigarh: [76.7794, 30.7333],
  Ranchi: [85.3096, 23.3441],
  Pune: [73.8567, 18.5204],
  Madurai: [78.1198, 9.9252],
  Bhubaneswar: [85.8245, 20.2961],
  Gurgaon: [77.0266, 28.4595],
  Shillong: [91.8933, 25.5788],
  Bhopal: [77.4126, 23.2599],
  Gandhinagar: [72.6369, 23.2156],
  Bhiwandi: [73.0483, 19.2813],
}

/** Pays africains : point de livraison = aéroport du modèle V7. */
export const PAYS_AF: Record<string, { at: LonLat; mode: string; km: number; unit: number; aero: string; port: string }> =
  Object.fromEntries(
    M7.afrique.pays_central.map((p) => [norm(p.pays), { at: [p.lon, p.lat] as LonLat, mode: p.mode, km: p.km, unit: p.unit, aero: p.aero, port: p.port }]),
  )

/** Code ISO 3166-1 numérique (identifiant world-atlas) des pays destinataires. */
export const ISO: Record<string, string> = {
  'Afrique du Sud': '710', Ghana: '288', Nigeria: '566', 'RD Congo': '180', 'Égypte': '818', "Côte d'Ivoire": '384',
  Kenya: '404', Maroc: '504', Libye: '434', Tanzanie: '834', Mali: '466', Tunisie: '788', Ouganda: '800', 'Guinée': '324',
  Mozambique: '508', Cameroun: '120', Angola: '024', 'Bénin': '204', 'Libéria': '430', 'Algérie': '012', Congo: '178',
  'Sénégal': '686', Botswana: '072', Zimbabwe: '716', Inde: '356',
}

// ---------------------------------------------------------------------------
// Routes maritimes (points de passage, lon/lat)
// ---------------------------------------------------------------------------

const SORTIE_SHANGHAI: LonLat[] = [
  [121.47, 31.23], [122.2, 30.9], [122.6, 30.2], [122.2, 28.0], [120.6, 25.2], [118.5, 23.0], [115.5, 20.5],
  [112.5, 15.0], [109.5, 9.0], [106.0, 4.5], [104.6, 1.6], [103.9, 1.2],
]
const MALACCA: LonLat[] = [[103.4, 1.3], [102.3, 2.2], [100.8, 3.2], [99.6, 4.3], [98.3, 5.6], [96.0, 6.2]]
const OCEAN_INDIEN_SUD: LonLat[] = [[88.0, 0.0], [75.0, -8.0], [62.0, -17.0], [52.0, -26.5], [44.0, -29.5]]

export const ROUTES_MER: Record<'durban' | 'pointe-noire' | 'nhava-sheva', LonLat[]> = {
  durban: [...SORTIE_SHANGHAI, ...MALACCA, ...OCEAN_INDIEN_SUD, [36.0, -30.6], [31.03, -29.87]],
  'pointe-noire': [
    ...SORTIE_SHANGHAI, ...MALACCA, ...OCEAN_INDIEN_SUD,
    [36.0, -34.5], [25.0, -36.2], [18.5, -35.2], [14.0, -30.0], [10.5, -20.0], [10.0, -12.0], [11.5, -6.0], [11.86, -4.78],
  ],
  'nhava-sheva': [
    ...SORTIE_SHANGHAI, ...MALACCA,
    [92.0, 6.0], [86.0, 5.6], [81.0, 5.4], [78.0, 6.8], [75.8, 8.8], [73.5, 13.5], [72.4, 17.0], [72.95, 18.95],
  ],
}

// ---------------------------------------------------------------------------
// Tracés
// ---------------------------------------------------------------------------

/** Courbe de Catmull-Rom passant par les points de passage. */
export function smooth(pts: LonLat[], perSeg = 10): LonLat[] {
  if (pts.length < 3) return pts
  const out: LonLat[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg
      const t2 = t * t
      const t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(pts[pts.length - 1])
  return out
}

/** Arc plan (Bézier quadratique) entre deux points, bombé de `bow` × la longueur. */
export function arc(a: LonLat, b: LonLat, bow = 0.18, n = 48): LonLat[] {
  const mx = (a[0] + b[0]) / 2
  const my = (a[1] + b[1]) / 2
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const c: LonLat = [mx - dy * bow, my + dx * bow]
  const out: LonLat[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]])
  }
  return out
}

/** Horodatage normalisé (0 → 1000) proportionnel à la distance parcourue : sert à l'animation. */
export function stamps(path: LonLat[]): number[] {
  const d = [0]
  for (let i = 1; i < path.length; i++) {
    const dx = path[i][0] - path[i - 1][0]
    const dy = path[i][1] - path[i - 1][1]
    d.push(d[i - 1] + Math.hypot(dx, dy))
  }
  const L = d[d.length - 1] || 1
  return d.map((x) => (x / L) * 1000)
}
