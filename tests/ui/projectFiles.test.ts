import { describe, expect, it } from 'vitest'
import { projectDownloadFileName } from '../../src/ui/projectFiles'

describe('project file downloads', () => {
  it('derives a safe native filename from the project name', () => {
    expect(projectDownloadFileName('My VIC: Demo / PAL')).toBe(
      'My VIC- Demo - PAL.vic20sdd.json',
    )
    expect(projectDownloadFileName('   ')).toBe('vic20-project.vic20sdd.json')
  })
})
