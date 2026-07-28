import type { ProjectSnapshot } from '../domain/types'

export function projectDownloadFileName(projectName: string): string {
  const safeName = projectName
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/[. ]+$/g, '')
    .replace(/\s+/g, ' ')
  return `${safeName || 'vic20-project'}.vic20sdd.json`
}

export async function downloadProjectFile(
  ownerDocument: Document,
  project: ProjectSnapshot,
): Promise<void> {
  const ownerWindow = ownerDocument.defaultView
  if (ownerWindow === null) {
    throw new Error('Project download requires a browser window')
  }
  const { serializeProjectFile } = await import('../io/native/projectFile')
  const blob = new Blob([serializeProjectFile(project)], {
    type: 'application/json;charset=utf-8',
  })
  const url = ownerWindow.URL.createObjectURL(blob)
  const link = ownerDocument.createElement('a')
  link.href = url
  link.download = projectDownloadFileName(project.name)
  link.hidden = true
  ownerDocument.body.append(link)
  link.click()
  link.remove()
  ownerWindow.setTimeout(() => ownerWindow.URL.revokeObjectURL(url), 0)
}
