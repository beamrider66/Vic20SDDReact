import { describe, expect, it } from 'vitest'
import {
  legacyProjectDownloadFileName,
  legacyProjectNameFromFileName,
  projectDownloadFileName,
} from '../../src/ui/projectFiles'

describe('project file downloads', () => {
  it('derives a safe native filename from the project name', () => {
    expect(projectDownloadFileName('My VIC: Demo / PAL')).toBe(
      'My VIC- Demo - PAL.vic20sdd.json',
    )
    expect(projectDownloadFileName('   ')).toBe('vic20-project.vic20sdd.json')
  })

  it('derives a code-friendly legacy filename from the project name', () => {
    expect(legacyProjectDownloadFileName('My VIC: Demo / PAL')).toBe(
      'My VIC- Demo - PAL.txt',
    )
  })

  it('uses the imported legacy filename as the project name', () => {
    expect(legacyProjectNameFromFileName('Popeye screen.txt')).toBe(
      'Popeye screen',
    )
    expect(legacyProjectNameFromFileName('.txt')).toBe(
      'Imported legacy project',
    )
  })
})
