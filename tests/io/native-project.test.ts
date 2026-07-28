import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  NATIVE_PROJECT_FILE_TYPE,
  ProjectFileError,
  parseProjectFile,
  serializeProjectFile,
} from '../../src/io/native/projectFile'

describe('native project files', () => {
  it('round-trips the complete project without losing names or identifiers', () => {
    const project = createDefaultProject({
      name: 'Native round trip',
      columns: 4,
      rows: 3,
      characterHeight: 16,
      videoStandard: 'NTSC',
    })
    project.registers.auxiliary = 15
    project.backgroundCharacter = 96
    project.target.paletteId = 'vice'
    project.characters[17]!.rows[15] = 0xaa
    project.screens[0]!.id = 'opening-screen'
    project.screens[0]!.name = 'Opening screen'
    project.screens[0]!.colourRam[4] = 14

    const text = serializeProjectFile(project)

    expect(JSON.parse(text)).toMatchObject({
      fileType: NATIVE_PROJECT_FILE_TYPE,
      schemaVersion: 4,
    })
    expect(parseProjectFile(text)).toEqual(project)
  })

  it('migrates the pre-release schema 0 envelope', () => {
    const project = createDefaultProject({ name: 'Old envelope' })
    const text = JSON.stringify({ schemaVersion: 0, project })

    expect(parseProjectFile(text)).toEqual(project)
  })

  it('migrates schema 1 from the implicit VIC-20 profile', () => {
    const project = createDefaultProject({ name: 'Schema one' })
    const {
      hardware: _hardware,
      paletteId: _paletteId,
      ...legacyTarget
    } = project.target
    const text = JSON.stringify({
      fileType: NATIVE_PROJECT_FILE_TYPE,
      schemaVersion: 1,
      project: {
        ...project,
        target: { profile: 'standard', ...legacyTarget },
      },
    })

    expect(parseProjectFile(text)).toEqual(project)
  })

  it('migrates schema 2 to the matching VICE Mike palette', () => {
    const project = createDefaultProject({
      name: 'Schema two NTSC',
      videoStandard: 'NTSC',
    })
    const { paletteId: _paletteId, ...legacyTarget } = project.target
    const text = JSON.stringify({
      fileType: NATIVE_PROJECT_FILE_TYPE,
      schemaVersion: 2,
      project: { ...project, target: legacyTarget },
    })

    expect(parseProjectFile(text)).toEqual(project)
  })

  it('defaults schema 3 projects to background character 32', () => {
    const project = createDefaultProject({ name: 'Schema three' })
    const { backgroundCharacter: _backgroundCharacter, ...legacyProject } = project
    const text = JSON.stringify({
      fileType: NATIVE_PROJECT_FILE_TYPE,
      schemaVersion: 3,
      project: legacyProject,
    })

    expect(parseProjectFile(text)).toEqual(project)
  })

  it('rejects malformed JSON and future schema versions with useful boundaries', () => {
    expect(() => parseProjectFile('{broken')).toThrow(ProjectFileError)
    expect(() =>
      parseProjectFile(JSON.stringify({ schemaVersion: 99, project: {} })),
    ).toThrow('Unsupported native project schema version 99')
  })

  it('rejects structurally plausible but hardware-invalid project data', () => {
    const project = createDefaultProject()
    project.registers.border = 8
    const text = JSON.stringify({
      fileType: NATIVE_PROJECT_FILE_TYPE,
      schemaVersion: 4,
      project,
    })

    expect(() => parseProjectFile(text)).toThrow('failed schema validation')
  })
})
