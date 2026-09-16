import { describe, expect, it, vi } from 'vitest'
import { InvalidProjectCommandError } from '../../src/domain/commands'
import { ProjectHistory } from '../../src/domain/history'
import { createDefaultProject } from '../../src/domain/project'

describe('pervasive project history', () => {
  it('undoes and redoes a shared auxiliary-register change', () => {
    const history = new ProjectHistory(createDefaultProject())

    history.execute('Set auxiliary colour', {
      type: 'register/set-colour',
      register: 'auxiliary',
      value: 14,
    })

    expect(history.project.registers.auxiliary).toBe(14)
    expect(history.status).toMatchObject({ canUndo: true, undoLabel: 'Set auxiliary colour' })
    expect(history.undo()).toBe(true)
    expect(history.project.registers.auxiliary).toBe(2)
    expect(history.redo()).toBe(true)
    expect(history.project.registers.auxiliary).toBe(14)
  })

  it('undoes and redoes the project background character', () => {
    const history = new ProjectHistory(createDefaultProject())

    history.execute('Set background character to 96', {
      type: 'project/set-background-character',
      character: 96,
    })

    expect(history.project.backgroundCharacter).toBe(96)
    history.undo()
    expect(history.project.backgroundCharacter).toBe(32)
    history.redo()
    expect(history.project.backgroundCharacter).toBe(96)
  })

  it('undoes and redoes the keyboard character base', () => {
    const history = new ProjectHistory(createDefaultProject())

    history.execute('Set keyboard character base to 64', {
      type: 'project/set-keyboard-character-base',
      character: 64,
    })

    expect(history.project.keyboardCharacterBase).toBe(64)
    history.undo()
    expect(history.project.keyboardCharacterBase).toBe(0)
    history.redo()
    expect(history.project.keyboardCharacterBase).toBe(64)
  })

  it('switches character size while preserving shared rows and supports undo', () => {
    const history = new ProjectHistory(
      createDefaultProject({ characterTemplate: 'blank' }),
    )
    history.execute('Paint row before resizing', {
      type: 'character/replace-bitmap',
      characterIndex: 0,
      rows: [1, 2, 3, 4, 5, 6, 7, 8],
    })

    history.execute('Set character size to 8 × 16', {
      type: 'character/set-height',
      height: 16,
    })

    expect(history.project.target.characterHeight).toBe(16)
    expect(history.project.characters[0]!.rows).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 0, 0, 0, 0, 0,
    ])
    history.undo()
    expect(history.project.target.characterHeight).toBe(8)
    expect(history.project.characters[0]!.rows).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('changes character, colour, and MC mode as one cell transaction', () => {
    const history = new ProjectHistory(
      createDefaultProject({ columns: 1, rows: 1 }),
    )

    history.execute('Paint screen cell', {
      type: 'screen/set-cell',
      screenId: 'screen-0',
      cellIndex: 0,
      character: 7,
      characterColour: 6,
      multicolour: true,
    })

    expect(history.project.screens[0]!.characterRam[0]).toBe(7)
    expect(history.project.screens[0]!.colourRam[0]).toBe(14)

    history.undo()
    expect(history.project.screens[0]!.characterRam[0]).toBe(32)
    expect(history.project.screens[0]!.colourRam[0]).toBe(6)
  })

  it('stores the correct VIC selector bits for multicolour pixels', () => {
    const history = new ProjectHistory(
      createDefaultProject({ characterTemplate: 'blank' }),
    )

    history.execute('Paint AUX pixel', {
      type: 'character/paint-pixel',
      characterIndex: 0,
      row: 0,
      column: 1,
      mode: 'multicolour',
      source: 'auxiliary',
    })

    expect(history.project.characters[0]!.rows[0]).toBe(0b00110000)
    history.undo()
    expect(history.project.characters[0]!.rows[0]).toBe(0)
  })

  it('groups a dragged character stroke into one undo entry', () => {
    const history = new ProjectHistory(
      createDefaultProject({ characterTemplate: 'blank' }),
    )

    history.execute('Paint character 0 stroke', {
      type: 'project/batch',
      commands: [0, 1, 2].map((column) => ({
        type: 'character/paint-pixel' as const,
        characterIndex: 0,
        row: 0,
        column,
        mode: 'hires' as const,
        source: 'character' as const,
      })),
    })

    expect(history.project.characters[0]!.rows[0]).toBe(0b11100000)
    expect(history.status.undoLabel).toBe('Paint character 0 stroke')
    history.undo()
    expect(history.project.characters[0]!.rows[0]).toBe(0)
    expect(history.status.canUndo).toBe(false)
  })

  it('groups a tile paint stroke (map cells + tile cells) into one undo entry', () => {
    const history = new ProjectHistory(
      createDefaultProject({
        tileCharRows: 1,
        tileCharCols: 2,
        tileMapRows: 1,
        tileMapCols: 3,
      }),
    )

    // A stroke that paints three map cells and rewrites two character cells
    // of the focused tile must be a single undoable entry.
    history.execute('Paint tile stroke', {
      type: 'project/batch',
      commands: [
        { type: 'tilemap/set-cell', cellIndex: 0, tileIndex: 0 },
        { type: 'tilemap/set-cell', cellIndex: 1, tileIndex: 0 },
        { type: 'tilemap/set-cell', cellIndex: 2, tileIndex: 0 },
        { type: 'tile/set-char-cell', tileIndex: 0, charCellIndex: 0, character: 65 },
        { type: 'tile/set-char-cell', tileIndex: 0, charCellIndex: 1, character: 66 },
      ],
    })

    expect(history.project.tileMap.cells).toEqual([0, 0, 0])
    expect(history.project.tileSet.tiles[0]!.charCells).toEqual([65, 66])
    expect(history.status.undoLabel).toBe('Paint tile stroke')

    history.undo()
    expect(history.project.tileSet.tiles[0]!.charCells).toEqual([0, 0])
    expect(history.status.canUndo).toBe(false)
  })

  it('replaces a complete character bitmap as one undoable command', () => {
    const history = new ProjectHistory(createDefaultProject())
    const original = [...history.project.characters[7]!.rows]

    history.execute('Invert character 7', {
      type: 'character/replace-bitmap',
      characterIndex: 7,
      rows: original.map((row) => row ^ 0xff),
    })

    expect(history.project.characters[7]!.rows).toEqual(
      original.map((row) => row ^ 0xff),
    )
    history.undo()
    expect(history.project.characters[7]!.rows).toEqual(original)
  })

  it('rejects non-hardware colour sources in hires mode without adding history', () => {
    const history = new ProjectHistory(createDefaultProject())

    expect(() =>
      history.execute('Invalid hires paint', {
        type: 'character/paint-pixel',
        characterIndex: 0,
        row: 0,
        column: 0,
        mode: 'hires',
        source: 'auxiliary',
      }),
    ).toThrow(InvalidProjectCommandError)
    expect(history.status.canUndo).toBe(false)
  })

  it('groups a multi-part operation into one atomic undo entry', () => {
    const history = new ProjectHistory(createDefaultProject())

    history.execute('Apply colour theme', {
      type: 'project/batch',
      commands: [
        { type: 'register/set-colour', register: 'background', value: 6 },
        { type: 'register/set-colour', register: 'border', value: 5 },
        { type: 'register/set-colour', register: 'auxiliary', value: 10 },
      ],
    })

    expect(history.project.registers).toMatchObject({
      background: 6,
      border: 5,
      auxiliary: 10,
    })
    history.undo()
    expect(history.project.registers).toMatchObject({
      background: 1,
      border: 3,
      auxiliary: 2,
    })
    expect(history.status.canUndo).toBe(false)
  })

  it('remaps screen character references from one snapshot and undoes atomically', () => {
    const history = new ProjectHistory(
      createDefaultProject({ columns: 3, rows: 1 }),
    )
    history.execute('Prepare references', {
      type: 'project/batch',
      commands: [1, 2, 1].map((character, cellIndex) => ({
        type: 'screen/set-cell' as const,
        screenId: 'screen-0',
        cellIndex,
        character,
      })),
    })

    history.execute('Swap references', {
      type: 'screen/remap-characters',
      mappings: [
        { source: 1, target: 2 },
        { source: 2, target: 1 },
      ],
    })

    expect(history.project.screens[0]!.characterRam).toEqual([2, 1, 2])
    history.undo()
    expect(history.project.screens[0]!.characterRam).toEqual([1, 2, 1])
  })

  it('notifies all observers after execute, undo, and redo', () => {
    const history = new ProjectHistory(createDefaultProject())
    const listener = vi.fn()
    history.subscribe(listener)

    history.execute('Rename project', { type: 'project/rename', name: 'Demo' })
    history.undo()
    history.redo()

    expect(listener).toHaveBeenCalledTimes(3)
  })

  it('starts a new project with empty undo and redo history', () => {
    const history = new ProjectHistory(createDefaultProject())
    history.execute('Change AUX', {
      type: 'register/set-colour',
      register: 'auxiliary',
      value: 9,
    })
    history.undo()

    history.reset(createDefaultProject({ name: 'Fresh project' }))

    expect(history.project.name).toBe('Fresh project')
    expect(history.status).toEqual({ canUndo: false, canRedo: false })
    expect(Object.isFrozen(history.project)).toBe(true)
    expect(history.isDirty).toBe(false)
  })

  it('tracks the saved state through execute, undo, and redo', () => {
    const history = new ProjectHistory(createDefaultProject())
    expect(history.isDirty).toBe(false)

    history.execute('Change AUX', {
      type: 'register/set-colour',
      register: 'auxiliary',
      value: 9,
    })
    expect(history.isDirty).toBe(true)
    expect(history.markClean()).toBe(true)
    expect(history.isDirty).toBe(false)

    history.undo()
    expect(history.isDirty).toBe(true)
    history.redo()
    expect(history.isDirty).toBe(false)
  })

  it('preserves the top-left screen region when an atomic resize is undone', () => {
    const history = new ProjectHistory(
      createDefaultProject({ columns: 2, rows: 2 }),
    )
    history.execute('Set lower-right cell', {
      type: 'screen/set-cell',
      screenId: 'screen-0',
      cellIndex: 3,
      character: 9,
    })
    history.execute('Shrink screens', {
      type: 'screen/resize-all',
      columns: 1,
      rows: 1,
    })

    expect(history.project.screens[0]!.characterRam).toEqual([32])
    history.undo()
    expect(history.project.screens[0]!.characterRam).toEqual([32, 32, 32, 9])
  })

  it('initializes newly expanded screen cells with the hardware foreground', () => {
    const history = new ProjectHistory(
      createDefaultProject({ columns: 1, rows: 1 }),
    )

    history.execute('Expand screens', {
      type: 'screen/resize-all',
      columns: 2,
      rows: 1,
    })

    expect(history.project.screens[0]!.colourRam).toEqual([6, 6])
  })

  it('initializes newly expanded screen cells with the background character', () => {
    const history = new ProjectHistory(
      createDefaultProject({
        columns: 1,
        rows: 1,
        screenTemplate: 'blank',
        backgroundCharacter: 96,
      }),
    )

    history.execute('Expand screens', {
      type: 'screen/resize-all',
      columns: 2,
      rows: 1,
    })

    expect(history.project.screens[0]!.characterRam).toEqual([96, 96])
  })

  it('bounds retained history without discarding the latest command', () => {
    const history = new ProjectHistory(createDefaultProject(), { maxEntries: 2 })

    for (const value of [3, 4, 5]) {
      history.execute(`Set auxiliary ${value}`, {
        type: 'register/set-colour',
        register: 'auxiliary',
        value,
      })
    }

    expect(history.undo()).toBe(true)
    expect(history.project.registers.auxiliary).toBe(4)
    expect(history.undo()).toBe(true)
    expect(history.project.registers.auxiliary).toBe(3)
    expect(history.undo()).toBe(false)
  })

  it('clears the redo branch and its memory when a new command follows undo', () => {
    const history = new ProjectHistory(createDefaultProject())
    history.execute('First', {
      type: 'register/set-colour',
      register: 'background',
      value: 2,
    })
    history.undo()
    history.execute('Replacement', {
      type: 'register/set-colour',
      register: 'background',
      value: 4,
    })

    expect(history.status.canRedo).toBe(false)
    expect(history.redo()).toBe(false)
  })
})
