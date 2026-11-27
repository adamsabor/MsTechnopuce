import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { LineChart, ScatterChart } from 'echarts/charts'
import { GridComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import type { Pt } from '../engine'

echarts.use([LineChart, ScatterChart, GridComponent, MarkLineComponent, TooltipComponent, SVGRenderer])

export interface CurveProps {
  points: readonly Pt[]
  /** Points publiés dans le dossier (affichés en pastilles). */
  dossier?: readonly Pt[]
  current: Pt
  baseline: Pt
  fx: (x: number) => string
  fy: (y: number) => string
  /** Ligne horizontale de référence (ex. coût actuel). */
  refY?: { y: number; label: string }
  /** Ligne verticale d'alerte (ex. seuil 25 %). */
  alertX?: { x: number; label: string }
  yLabel: string
}

const INK = '#0F1B2D'
const MUTED = '#6B7685'
const FAINT = '#9AA3B0'
const LINE = '#E3E6EB'
const ACCENT = '#1B5FC1'
const ALERT = '#B42318'

/** Pas de graduation lisible selon l'étendue (0,05 / 0,1 / 0,2). */
const step = (span: number) => (span > 0.5 ? 0.2 : span > 0.2 ? 0.1 : 0.05)
const niceFloor = (v: number, span: number) => Math.floor(v / step(span) + 1e-9) * step(span)
const niceCeil = (v: number, span: number) => Math.ceil(v / step(span) - 1e-9) * step(span)

export function Curve({ points, dossier = [], current, baseline, fx, fy, refY, alertX, yLabel }: CurveProps) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!el.current) return
    const c = echarts.init(el.current, undefined, { renderer: 'svg' })
    chart.current = c
    const ro = new ResizeObserver(() => c.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      c.dispose()
    }
  }, [])

  useEffect(() => {
    const c = chart.current
    if (!c) return
    const ys = [...points.map((p) => p.y), refY?.y ?? points[0].y]
    const lo = Math.min(...ys)
    const hi = Math.max(...ys)
    const pad = (hi - lo) * 0.12 || 0.05
    const markLines: any[] = []
    if (refY)
      markLines.push({
        yAxis: refY.y,
        lineStyle: { color: INK, type: [4, 4], width: 1, opacity: 0.45 },
        label: { formatter: refY.label, position: 'insideEndTop', color: MUTED, fontSize: 11, fontFamily: 'Inter' },
      })
    if (alertX)
      markLines.push({
        xAxis: alertX.x,
        lineStyle: { color: ALERT, type: [4, 4], width: 1, opacity: 0.8 },
        label: { formatter: alertX.label, position: 'end', color: ALERT, fontSize: 11, fontFamily: 'Inter', distance: 6 },
      })

    c.setOption(
      {
        animationDuration: 200,
        animationDurationUpdate: 200,
        animationEasingUpdate: 'cubicOut',
        grid: { left: 8, right: 22, top: 34, bottom: 8, containLabel: true },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'line', lineStyle: { color: LINE } },
          backgroundColor: '#fff',
          borderColor: LINE,
          textStyle: { color: INK, fontFamily: 'Inter', fontSize: 12 },
          formatter: (ps: any) => {
            const p = Array.isArray(ps) ? ps.find((q: any) => q.seriesName === 'courbe') ?? ps[0] : ps
            return `${fx(p.value[0])}<br/><b>${fy(p.value[1])}</b>`
          },
        },
        xAxis: {
          type: 'value',
          min: points[0].x,
          max: points[points.length - 1].x,
          axisLine: { lineStyle: { color: LINE } },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { color: FAINT, fontSize: 11, fontFamily: 'Inter', formatter: (v: number) => fx(v).replace(' m²', ''), hideOverlap: true },
        },
        yAxis: {
          type: 'value',
          name: yLabel,
          nameTextStyle: { color: FAINT, fontSize: 11, fontFamily: 'Inter', align: 'left', padding: [0, 0, 0, -4] },
          min: niceFloor(lo - pad, hi - lo),
          max: niceCeil(hi + pad, hi - lo),
          interval: step(hi - lo),
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: '#EEF0F3' } },
          axisLabel: { color: FAINT, fontSize: 11, fontFamily: 'Inter', formatter: (v: number) => fy(v).replace(' M€', '') },
        },
        series: [
          {
            name: 'courbe',
            type: 'line',
            data: points.map((p) => [p.x, p.y]),
            showSymbol: false,
            smooth: false,
            lineStyle: { color: ACCENT, width: 2 },
            areaStyle: { color: 'rgba(27,95,193,0.06)', origin: 'start' },
            markLine: { silent: true, symbol: 'none', data: markLines },
            z: 2,
          },
          {
            name: 'dossier',
            type: 'scatter',
            data: dossier.map((p) => [p.x, p.y]),
            symbolSize: 7,
            itemStyle: { color: '#fff', borderColor: ACCENT, borderWidth: 1.5 },
            z: 3,
          },
          {
            name: 'baseline',
            type: 'scatter',
            data: [[baseline.x, baseline.y]],
            symbolSize: 14,
            itemStyle: { color: 'rgba(255,255,255,0.7)', borderColor: FAINT, borderWidth: 1.5, borderType: 'dashed' },
            z: 4,
          },
          {
            name: 'actuel',
            type: 'scatter',
            data: [[current.x, current.y]],
            symbolSize: 13,
            itemStyle: { color: ACCENT, borderColor: '#fff', borderWidth: 2.5, shadowBlur: 4, shadowColor: 'rgba(15,27,45,.25)' },
            z: 5,
          },
        ],
      },
      { notMerge: false, lazyUpdate: true },
    )
  }, [points, dossier, current.x, current.y, baseline.x, baseline.y, fx, fy, refY, alertX, yLabel])

  return <div ref={el} className="h-[220px] w-full" />
}
