import bibliography from './bibliography.json'
import { Logo } from '../design-system/components/brand/Logo'

export function BibliographyPage() {
  return (
    <main className="privacy-page bibliography-page">
      <article className="panel privacy-panel bibliography-panel">
        <header className="privacy-header">
          <Logo variant="horizontal" size={42} />
          <h1>Bibliografia scientifica e tecnica</h1>
          <p>Aggiornata il {bibliography.updatedAt}</p>
        </header>

        <section className="bibliography-intro" aria-labelledby="bibliography-scope">
          <h2 id="bibliography-scope">Come leggere queste fonti</h2>
          <p>
            Questa bibliografia raccoglie sia le fonti collegate direttamente ai controlli di Bubbler, sia
            riferimenti scientifici e tecnici utili a contestualizzarli. Documentano fenomeni, metodi di misura
            e fattori di rischio; non trasformano le soglie applicative in valori universali e non sostituiscono
            assaggio, laboratorio o valutazione dell'enologo.
          </p>
          <p>
            Bubbler usa queste conoscenze come supporto decisionale: separa il dato osservato, la lettura prudente
            e la prossima verifica utile. Non prescrive dosi o interventi.
          </p>
        </section>

        {bibliography.sections.map((section) => (
          <section className="bibliography-section" aria-labelledby={`bibliography-${section.id}`} key={section.id}>
            <div className="bibliography-section-heading">
              <h2 id={`bibliography-${section.id}`}>{section.title}</h2>
              <p>{section.description}</p>
            </div>
            <ol className="bibliography-list">
              {section.entries.map((entry) => (
                <li key={entry.sourceId}>
                  <cite>{entry.citation}</cite>
                  <p>{entry.relevance}</p>
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Consulta la fonte: ${entry.citation}`}
                  >
                    Consulta la fonte
                  </a>
                </li>
              ))}
            </ol>
          </section>
        ))}

        <div className="actions privacy-actions">
          <a className="link ghost" href="./">Torna a Bubbler</a>
        </div>
      </article>
    </main>
  )
}
