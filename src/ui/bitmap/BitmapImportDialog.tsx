import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import type { ProjectSnapshot } from '../../domain/types'
import type { BitmapBuffer, BitmapRect } from './bitmapOperations'
import type { BitmapEditorConfig } from './bitmapSelection'
import { convertImageToBitmapBuffer } from './imageImport'

export function BitmapImportDialog({
  project, screen, config, selection, onImport, onClose,
}: {
  readonly project: ProjectSnapshot
  readonly screen: ProjectSnapshot['screens'][number]
  readonly config: BitmapEditorConfig
  readonly selection: BitmapRect
  readonly onImport: (buffer: BitmapBuffer) => void
  readonly onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState<ImageBitmap>()
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState<string>()

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  useEffect(() => () => image?.close(), [image])

  useEffect(() => {
    const canvas = previewRef.current
    const context = canvas?.getContext('2d')
    if (canvas === null || canvas === undefined || context == null || image === undefined) return
    context.imageSmoothingEnabled = true
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
  }, [image])

  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (file === undefined) return
    try {
      const next = await createImageBitmap(file)
      image?.close()
      setImage(next)
      setFileName(file.name)
      setError(undefined)
    } catch {
      setError('The selected file could not be decoded as an image.')
    }
  }

  const importImage = () => {
    if (image === undefined) return
    const canvas = dialogRef.current?.ownerDocument.createElement('canvas')
    if (canvas === undefined) return
    canvas.width = selection.width
    canvas.height = selection.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context === null) {
      setError('Image conversion is not available in this browser.')
      return
    }
    context.imageSmoothingEnabled = true
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    onImport(convertImageToBitmapBuffer(
      context.getImageData(0, 0, canvas.width, canvas.height),
      project, screen, config, selection, true,
    ))
  }

  return (
    <dialog ref={dialogRef} className="bitmap-import-dialog" onCancel={(event) => {
      event.preventDefault(); onClose()
    }}>
      <header><strong>Import image into bitmap selection</strong></header>
      <p>The image will be stretched to {selection.width} × {selection.height} pixels and converted to the VIC colours available in each character cell.</p>
      <label className="bitmap-import-file">
        <span>Image file</span>
        <input type="file" accept="image/*" onChange={(event) => void chooseImage(event)} />
      </label>
      <div className="bitmap-import-preview">
        {image === undefined ? <span>Choose an image to preview</span> : (
          <canvas ref={previewRef} width={selection.width} height={selection.height} aria-label={`Preview of ${fileName}`} />
        )}
      </div>
      {error === undefined ? null : <p className="form-error" role="alert">{error}</p>}
      <footer>
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button type="button" disabled={image === undefined} onClick={importImage}>Import</button>
      </footer>
    </dialog>
  )
}
