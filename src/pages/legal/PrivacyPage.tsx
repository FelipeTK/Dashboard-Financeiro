import { PRIVACY_DOCUMENT } from '../../content/legal'
import { LegalDocumentPage } from './LegalDocumentPage'

export function PrivacyPage() {
  return (
    <LegalDocumentPage
      title={PRIVACY_DOCUMENT.title}
      updatedAt={PRIVACY_DOCUMENT.updatedAt}
      intro={PRIVACY_DOCUMENT.intro}
      sections={PRIVACY_DOCUMENT.sections}
    />
  )
}
