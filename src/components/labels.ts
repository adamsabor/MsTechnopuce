/**
 * Placement des libellés sans chevauchement : glouton par priorité, quatre positions candidates
 * autour du point, en évitant les points visibles et les panneaux posés sur la carte.
 */

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface LabelIn {
  id: string
  text: string
  /** Position écran (px, repère du conteneur). */
  px: [number, number]
  /** Rayon du point en px. */
  r: number
  /** Libellé prioritaire : peut recouvrir un point de destination s'il n'a pas d'autre place. */
  force?: boolean
  size: number
  prio: number
}

export interface LabelOut {
  id: string
  anchor: 'start' | 'end' | 'middle'
  baseline: 'center' | 'top' | 'bottom'
  offset: [number, number]
}

const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

let ctx: CanvasRenderingContext2D | null = null
export function textWidth(text: string, size: number) {
  ctx ??= document.createElement('canvas').getContext('2d')
  if (!ctx) return text.length * size * 0.58
  ctx.font = `600 ${size}px Inter, system-ui, sans-serif`
  return ctx.measureText(text).width
}

export function place(
  labels: LabelIn[],
  dots: { px: [number, number]; r: number; soft?: boolean }[],
  avoid: Rect[],
  W: number,
  H: number,
): LabelOut[] {
  const box = (d: (typeof dots)[number]) => ({ x: d.px[0] - d.r - 1, y: d.px[1] - d.r - 1, w: 2 * d.r + 2, h: 2 * d.r + 2 })
  const taken: Rect[] = [...avoid, ...dots.filter((d) => !d.soft).map(box)]
  const soft: Rect[] = dots.filter((d) => d.soft).map(box)
  const out: LabelOut[] = []
  const pad = 2
  for (const l of [...labels].sort((a, b) => b.prio - a.prio)) {
    const [x, y] = l.px
    if (x < -40 || y < -20 || x > W + 40 || y > H + 20) continue
    const tw = textWidth(l.text, l.size)
    const th = l.size * 1.2
    const g = l.r + 5
    const cands: { box: Rect; o: LabelOut }[] = [
      { box: { x: x + g, y: y - th / 2, w: tw, h: th }, o: { id: l.id, anchor: 'start', baseline: 'center', offset: [g, 0] } },
      { box: { x: x - g - tw, y: y - th / 2, w: tw, h: th }, o: { id: l.id, anchor: 'end', baseline: 'center', offset: [-g, 0] } },
      { box: { x: x - tw / 2, y: y - g - th, w: tw, h: th }, o: { id: l.id, anchor: 'middle', baseline: 'bottom', offset: [0, -g + 1] } },
      { box: { x: x - tw / 2, y: y + g, w: tw, h: th }, o: { id: l.id, anchor: 'middle', baseline: 'top', offset: [0, g - 1] } },
    ]
    const tries = l.force ? [true, false] : [true]
    let done = false
    for (const strict of tries) {
      for (const c of cands) {
        const b = { x: c.box.x - pad, y: c.box.y - pad, w: c.box.w + 2 * pad, h: c.box.h + 2 * pad }
        if (b.x < 4 || b.y < 4 || b.x + b.w > W - 4 || b.y + b.h > H - 4) continue
        if (taken.some((t) => hit(t, b))) continue
        if (strict && soft.some((t) => hit(t, b))) continue
        taken.push(b)
        out.push(c.o)
        done = true
        break
      }
      if (done) break
    }
  }
  return out
}
