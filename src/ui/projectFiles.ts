import type { ProjectSnapshot } from '../domain/types'
import type { LegacyExportOptions } from '../io/legacy/serializeLegacyProject'

function safeProjectFileStem(projectName: string): string {
  return (
    projectName
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
      .replace(/[. ]+$/g, '')
      .replace(/\s+/g, ' ') || 'vic20-project'
  )
}

export function projectDownloadFileName(projectName: string): string {
  return `${safeProjectFileStem(projectName)}.vic20sdd.json`
}

export function legacyProjectDownloadFileName(projectName: string): string {
  return `${safeProjectFileStem(projectName)}.txt`
}

export function legacyProjectNameFromFileName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[^.]+$/, '').trim()
  return withoutExtension || 'Imported legacy project'
}

function downloadTextFile(
  ownerDocument: Document,
  contents: string,
  fileName: string,
  type: string,
): void {
  const ownerWindow = ownerDocument.defaultView
  if (ownerWindow === null) {
    throw new Error('Project download requires a browser window')
  }
  const blob = new Blob([contents], { type })
  const url = ownerWindow.URL.createObjectURL(blob)
  const link = ownerDocument.createElement('a')
  link.href = url
  link.download = fileName
  link.hidden = true
  ownerDocument.body.append(link)
  link.click()
  link.remove()
  ownerWindow.setTimeout(() => ownerWindow.URL.revokeObjectURL(url), 0)
}

export function minigrafikDownloadFileName(projectName: string): string {
  return `${safeProjectFileStem(projectName)}.prg`
}

export async function downloadMinigrafikFile(
  ownerDocument: Document,
  project: ProjectSnapshot,
): Promise<void> {
  const ownerWindow = ownerDocument.defaultView
  if (ownerWindow === null) {
    throw new Error('Project download requires a browser window')
  }
  const { serializeMinigrafikProject } = await import('../io/minigrafik')
  const bytes = serializeMinigrafikProject(project)
  const contents = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer
  const blob = new Blob([contents], {
    type: 'application/octet-stream',
  })
  const url = ownerWindow.URL.createObjectURL(blob)
  const link = ownerDocument.createElement('a')
  link.href = url
  link.download = minigrafikDownloadFileName(project.name)
  link.hidden = true
  ownerDocument.body.append(link)
  link.click()
  link.remove()
  ownerWindow.setTimeout(() => ownerWindow.URL.revokeObjectURL(url), 0)
}

export async function downloadProjectFile(
  ownerDocument: Document,
  project: ProjectSnapshot,
  fileName = projectDownloadFileName(project.name),
): Promise<void> {
  const { serializeProjectFile } = await import('../io/native/projectFile')
  downloadTextFile(
    ownerDocument,
    serializeProjectFile(project),
    fileName,
    'application/json;charset=utf-8',
  )
}

export async function downloadLegacyProjectFile(
  ownerDocument: Document,
  project: ProjectSnapshot,
  options: LegacyExportOptions = { radix: 'hex-dollar', rle: false },
): Promise<void> {
  const { serializeLegacyProject } = await import(
    '../io/legacy/serializeLegacyProject'
  )
  downloadTextFile(
    ownerDocument,
    serializeLegacyProject(project, options),
    legacyProjectDownloadFileName(project.name),
    'text/plain;charset=utf-8',
  )
}
