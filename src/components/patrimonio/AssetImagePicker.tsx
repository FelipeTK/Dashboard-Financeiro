import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'

export type PendingImage = {
  id: string
  file: File
  previewUrl: string
}

type AssetImagePickerProps = {
  files: PendingImage[]
  onChange: (files: PendingImage[]) => void
  maxFiles?: number
  /** Quando informado, também mostra imagens já salvas. */
  existing?: Array<{ id: string; url: string | null; isCover?: boolean }>
  onRemoveExisting?: (id: string) => void
  onSetCover?: (id: string) => void
  title?: string
  hint?: string
}

const MAX_SIZE = 8 * 1024 * 1024

function makePending(file: File): PendingImage {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
    file,
    previewUrl: URL.createObjectURL(file),
  }
}

export function AssetImagePicker({
  files,
  onChange,
  maxFiles = 20,
  existing = [],
  onRemoveExisting,
  onSetCover,
  title = 'Imagens',
  hint = 'Arraste, cole (Ctrl+V) ou selecione da galeria. Até 20 fotos.',
}: AssetImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = files.length + existing.length

  useEffect(() => {
    return () => {
      files.forEach((item) => URL.revokeObjectURL(item.previewUrl))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revoke only on unmount of current list via replace
  }, [])

  const addFiles = (list: FileList | File[]) => {
    setError(null)
    const incoming = Array.from(list).filter((file) => file.type.startsWith('image/'))
    if (incoming.length === 0) {
      setError('Envie apenas imagens.')
      return
    }

    const next: PendingImage[] = [...files]
    for (const file of incoming) {
      if (existing.length + next.length >= maxFiles) {
        setError(`Limite de ${maxFiles} fotos.`)
        break
      }
      if (file.size > MAX_SIZE) {
        setError(`${file.name} ultrapassa 8MB.`)
        continue
      }
      next.push(makePending(file))
    }
    onChange(next)
  }

  const removePending = (id: string) => {
    const target = files.find((item) => item.id === id)
    if (target) URL.revokeObjectURL(target.previewUrl)
    onChange(files.filter((item) => item.id !== id))
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (event.dataTransfer.files?.length) addFiles(event.dataTransfer.files)
  }

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) pasted.push(file)
        }
      }
      if (pasted.length) {
        event.preventDefault()
        addFiles(pasted)
      }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, existing.length, maxFiles])

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-snow">{title}</p>
        <p className="text-xs text-fog">{hint}</p>
      </div>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-8 text-center transition ${
          dragging
            ? 'border-sky bg-sky/10 text-baby'
            : 'border-line-soft bg-panel/60 text-fog hover:border-sky/40 hover:text-cloud'
        }`}
      >
        <Upload className="h-5 w-5" />
        <span className="text-sm">Solte as fotos aqui ou clique para selecionar</span>
        <span className="text-[11px]">
          {total}/{maxFiles} fotos
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files) addFiles(event.target.files)
          event.target.value = ''
        }}
      />

      {error && <p className="text-xs text-rose-300">{error}</p>}

      {(existing.length > 0 || files.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {existing.map((image) => (
            <Thumb
              key={image.id}
              src={image.url}
              badge={image.isCover ? 'Capa' : undefined}
              actions={
                <>
                  {onSetCover && !image.isCover && (
                    <button
                      type="button"
                      onClick={() => onSetCover(image.id)}
                      className="text-[11px] text-baby"
                    >
                      Definir capa
                    </button>
                  )}
                  {onRemoveExisting && (
                    <button
                      type="button"
                      onClick={() => onRemoveExisting(image.id)}
                      className="rounded-lg p-1 text-rose-300 hover:bg-rose-500/10"
                      aria-label="Remover imagem"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </>
              }
            />
          ))}
          {files.map((item) => (
            <Thumb
              key={item.id}
              src={item.previewUrl}
              badge="Nova"
              actions={
                <button
                  type="button"
                  onClick={() => removePending(item.id)}
                  className="rounded-lg p-1 text-rose-300 hover:bg-rose-500/10"
                  aria-label="Remover imagem"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              }
            />
          ))}
        </div>
      )}

      {total === 0 && (
        <div className="flex items-center gap-2 text-xs text-fog">
          <ImagePlus className="h-4 w-4" />
          Nenhuma foto adicionada ainda.
        </div>
      )}
    </div>
  )
}

function Thumb({
  src,
  badge,
  actions,
}: {
  src: string | null
  badge?: string
  actions: ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line-soft bg-elevated/40">
      {src ? (
        <img src={src} alt="" className="h-36 w-full object-cover" />
      ) : (
        <div className="flex h-36 items-center justify-center text-xs text-fog">Sem preview</div>
      )}
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <span className="text-[11px] text-fog">{badge ?? 'Foto'}</span>
        <div className="flex items-center gap-2">{actions}</div>
      </div>
    </div>
  )
}
