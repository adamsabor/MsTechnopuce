/**
 * Criticité d'un risque = probabilité × impact, chacun coté de 1 (faible) à 3 (élevé) dans le registre du dossier.
 * Sert à colorer la matrice (soutenance et salle de crise) : du vert au rouge, la case la plus critique ressort.
 * Aucune donnée nouvelle : c'est une lecture de la cotation du dossier.
 */
export type Criticite = 'critique' | 'forte' | 'moderee' | 'faible'

export const criticite = (score: number): Criticite => (score >= 9 ? 'critique' : score >= 6 ? 'forte' : score >= 3 ? 'moderee' : 'faible')

export const CRITICITE: Record<Criticite, { t: string; fond: string; trait: string }> = {
  critique: { t: 'Critique', fond: '#F6D2CE', trait: '#B42318' },
  forte: { t: 'Forte', fond: '#FBE0C6', trait: '#B54708' },
  moderee: { t: 'Modérée', fond: '#FAF0C4', trait: '#8A6D00' },
  faible: { t: 'Faible', fond: '#DCEFE4', trait: '#0B7A53' },
}

export const ORDRE_CRITICITE: Criticite[] = ['critique', 'forte', 'moderee', 'faible']

const NIV: Record<string, number> = { Faible: 1, Moyenne: 2, Moyen: 2, Élevée: 3, Élevé: 3 }

/** Score 1 à 9 d'après les libellés du dossier (« Élevée », « Moyen »…). */
export const scoreRisque = (probabilite: string, impact: string) => (NIV[probabilite] ?? 1) * (NIV[impact] ?? 1)
