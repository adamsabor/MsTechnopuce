/**
 * Notes de l'orateur, mises en forme sans changer un mot du support :
 * intertitres en surtitre, « Messages à faire passer » en liste, « Question probable » en encadré.
 */

const INTERTITRE = /^(Phrase d’ouverture|Messages à faire passer|Question probable|Phrase de conclusion|Début|Slide \d+ · .+)$/

interface Section {
  titre: string | null
  lignes: string[]
}

function decouper(notes: string): Section[] {
  const sections: Section[] = [{ titre: null, lignes: [] }]
  for (const brute of notes.split('\n')) {
    const ligne = brute.trim()
    if (!ligne) continue
    if (INTERTITRE.test(ligne)) sections.push({ titre: ligne, lignes: [] })
    else sections[sections.length - 1].lignes.push(ligne)
  }
  return sections.filter((s) => s.titre || s.lignes.length)
}

export function TexteNotes({ notes, className = '' }: { notes: string; /** Taille du texte (ex. text-[18px]). */ className?: string }) {
  return (
    <div className={`space-y-5 leading-relaxed text-ink-2 ${className}`}>
      {decouper(notes).map((s, k) => (
        <section key={k}>
          {s.titre && <div className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-accent">{s.titre}</div>}
          {s.titre === 'Messages à faire passer' ? (
            <ul className="space-y-1.5">
              {s.lignes.map((l, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="mt-[0.68em] h-[5px] w-[5px] shrink-0 rounded-full bg-accent" />
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          ) : s.titre === 'Question probable' ? (
            <div className="rounded-[10px] bg-accent-soft px-4 py-3">
              {s.lignes.map((l, j) => (
                <p key={j} className={j === 0 ? 'font-semibold text-ink' : 'mt-1'}>
                  {l}
                </p>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {s.lignes.map((l, j) => (
                <p key={j}>{l}</p>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
