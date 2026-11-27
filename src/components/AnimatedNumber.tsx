import { useEffect } from 'react'
import { motion, useSpring, useTransform } from 'framer-motion'

interface Props {
  value: number
  format: (v: number) => string
  /** Valeur de départ au premier affichage (compteur animé). */
  from?: number
  className?: string
}

/** Chiffre animé : suit la valeur par un ressort court (~200 ms), sans re-rendu React à chaque image. */
export function AnimatedNumber({ value, format, from, className = '' }: Props) {
  const mv = useSpring(from ?? value, { stiffness: 260, damping: 34, mass: 0.6 })
  useEffect(() => {
    mv.set(value)
  }, [mv, value])
  const text = useTransform(mv, format)
  return (
    <motion.span className={`tnum ${className}`} aria-label={format(value)}>
      {text}
    </motion.span>
  )
}
