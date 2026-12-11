import type { LegalDocument } from '../../content/legal'

export function LegalDocumentBody({ document }: { document: LegalDocument }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-fog">Última atualização: {document.updatedAt}</p>
        <p className="mt-3 text-sm leading-relaxed text-cloud">{document.intro}</p>
      </div>

      <div className="space-y-6">
        {document.sections.map((section, index) => (
          <section key={section.title}>
            <h3 className="font-display text-base font-semibold text-snow">
              {index + 1}. {section.title}
            </h3>
            <div className="mt-2 space-y-2">
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="text-sm leading-relaxed text-fog">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
