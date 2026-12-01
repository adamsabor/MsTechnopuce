/**
 * Liaison entre la présentation (écran projeté) et le mode orateur (seconde fenêtre du même navigateur).
 * BroadcastChannel : même origine, aucun serveur, fonctionne hors ligne.
 */

export type Message =
  /** Présentation → orateur : diapo affichée, heure de début de la soutenance. */
  | { type: 'etat'; i: number; debut: number | null; ouverte: boolean }
  /** Orateur → présentation : aller à une diapo. */
  | { type: 'aller'; i: number }
  /** Orateur → présentation : remettre le chronomètre à zéro. */
  | { type: 'chrono' }
  /** Orateur → présentation : demande l'état courant. */
  | { type: 'bonjour' }

const NOM = 'technopuce-soutenance'

export function canal(onMessage: (m: Message) => void) {
  if (typeof BroadcastChannel === 'undefined') return { envoyer: (_: Message) => {}, fermer: () => {} }
  const c = new BroadcastChannel(NOM)
  c.onmessage = (e) => onMessage(e.data as Message)
  return { envoyer: (m: Message) => c.postMessage(m), fermer: () => c.close() }
}

/** Ouvre (ou ramène au premier plan) la fenêtre du mode orateur. */
export function ouvrirOrateur() {
  const url = `${window.location.pathname}?orateur`
  const w = window.open(url, 'technopuce-orateur', 'popup,width=1280,height=780')
  w?.focus()
}
