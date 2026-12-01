import { useLayoutEffect, useRef, useState } from 'react'

/** Format de la scène : 16:9, dessinée en 1600 × 900 puis mise à l'échelle (vidéoprojecteur, fenêtre, aperçu). */
export const W = 1600
export const H = 900

/** Scène 16:9 à l'échelle de son conteneur : la diapo garde exactement la même composition partout. */
export function Scene({ children, className = 'relative' }: { children: React.ReactNode; /** Doit positionner la scène (relative ou absolute). */ className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [s, setS] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const maj = () => setS(Math.min(el.clientWidth / W, el.clientHeight / H))
    maj()
    const ro = new ResizeObserver(maj)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      {s > 0 && (
        <div className="absolute left-1/2 top-1/2" style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${s})` }}>
          {children}
        </div>
      )}
    </div>
  )
}
