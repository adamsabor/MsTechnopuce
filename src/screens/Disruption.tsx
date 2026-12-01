import { motion } from 'framer-motion'
import { SalleCrise } from './SalleCrise'

/** Onglet Disruption : la salle de crise (risque → briefing IA → propagation → décision chiffrée). */
export function Disruption() {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}>
      <SalleCrise />
    </motion.div>
  )
}
