import { FormModal } from '../ui/FormModal'
import { getLegalDocument, type LegalDocument } from '../../content/legal'
import { LegalDocumentBody } from './LegalDocumentBody'

type LegalDocumentModalProps = {
  open: boolean
  documentId: LegalDocument['id'] | null
  onClose: () => void
}

export function LegalDocumentModal({ open, documentId, onClose }: LegalDocumentModalProps) {
  const document = documentId ? getLegalDocument(documentId) : null

  return (
    <FormModal
      open={open && Boolean(document)}
      onClose={onClose}
      title={document?.title ?? ''}
      eyebrow="Documentos legais"
      maxWidthClassName="max-w-2xl"
    >
      {document ? <LegalDocumentBody document={document} /> : null}
    </FormModal>
  )
}
