import { TERMS_DOCUMENT } from '../../content/legal'
import { LegalDocumentPage } from './LegalDocumentPage'

export function TermsPage() {
  return (
    <LegalDocumentPage
      title={TERMS_DOCUMENT.title}
      updatedAt={TERMS_DOCUMENT.updatedAt}
      intro={TERMS_DOCUMENT.intro}
      sections={TERMS_DOCUMENT.sections}
    />
  )
}
