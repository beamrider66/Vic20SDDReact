import { describe, expect, it } from 'vitest'
import { VIC20_HARDWARE_PROFILE } from '../../src/hardware'
import { ProjectHistory } from '../../src/domain/history'
import { createDefaultProject } from '../../src/domain/project'
import {
  copyScreenSelection,
  createCutSelectionCommands,
  createDropSelectionCommands,
  createPasteSelectionCommands,
  type ScreenClipboard,
} from '../../src/ui/screen/clipboard'
import { ALL_SCREEN_AFFECTS } from '../../src/ui/screen/affects'

const selection = {
  anchorRow: 1,
  anchorColumn: 2,
  focusRow: 0,
  focusColumn: 1,
}

describe('Screen clipboard', () => {
  it('copies a normalized rectangle with decoded colour-RAM attributes', () => {
    expect(copyScreenSelection(
      VIC20_HARDWARE_PROFILE,
      {
        characterRam: [10, 11, 12, 13, 14, 15],
        colourRam: [0, 1, 10, 3, 12, 5],
      },
      3,
      selection,
    )).toEqual({
      columns: 2,
      rows: 2,
      cells: [
        { character: 11, characterColour: 1, multicolour: false },
        { character: 12, characterColour: 2, multicolour: true },
        { character: 14, characterColour: 4, multicolour: true },
        { character: 15, characterColour: 5, multicolour: false },
      ],
    })
  })

  it('cuts every selected cell back to the project background character', () => {
    expect(createCutSelectionCommands('screen-0', 3, selection, 96)).toEqual(
      [1, 2, 4, 5].map((cellIndex) => ({
        type: 'screen/set-cell',
        screenId: 'screen-0',
        cellIndex,
        character: 96,
        characterColour: 0,
        multicolour: false,
      })),
    )
  })

  it('clips an All paste at the destination screen edge', () => {
    const clipboard: ScreenClipboard = {
      columns: 2,
      rows: 2,
      cells: [
        { character: 1, characterColour: 2, multicolour: false },
        { character: 3, characterColour: 4, multicolour: true },
        { character: 5, characterColour: 6, multicolour: false },
        { character: 7, characterColour: 0, multicolour: true },
      ],
    }
    expect(createPasteSelectionCommands(
      clipboard,
      ALL_SCREEN_AFFECTS,
      'screen-0',
      3,
      2,
      { anchorRow: 1, anchorColumn: 2, focusRow: 1, focusColumn: 2 },
    )).toEqual([{
      type: 'screen/set-cell',
      screenId: 'screen-0',
      cellIndex: 5,
      character: 1,
      characterColour: 2,
      multicolour: false,
    }])
  })

  it('creates property-filtered MC and Colour paste commands', () => {
    const clipboard: ScreenClipboard = {
      columns: 1,
      rows: 1,
      cells: [{ character: 9, characterColour: 6, multicolour: true }],
    }
    const destination = {
      anchorRow: 0,
      anchorColumn: 0,
      focusRow: 0,
      focusColumn: 0,
    }
    expect(createPasteSelectionCommands(
      clipboard,
      { character: false, characterColour: false, multicolour: true },
      'screen-0', 2, 2, destination,
    )[0]).toEqual({
      type: 'screen/set-cell',
      screenId: 'screen-0',
      cellIndex: 0,
      multicolour: true,
    })
    expect(createPasteSelectionCommands(
      clipboard,
      { character: false, characterColour: true, multicolour: false },
      'screen-0', 2, 2, destination,
    )[0]).toEqual({
      type: 'screen/set-cell',
      screenId: 'screen-0',
      cellIndex: 0,
      characterColour: 6,
    })
  })

  it('applies paste special as one globally undoable transaction', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.screens[0]!.characterRam[0] = 45
    project.screens[0]!.colourRam[0] = 9
    const history = new ProjectHistory(project)
    const commands = createPasteSelectionCommands(
      {
        columns: 1,
        rows: 1,
        cells: [{ character: 7, characterColour: 6, multicolour: false }],
      },
      { character: false, characterColour: true, multicolour: false },
      'screen-0',
      1,
      1,
      { anchorRow: 0, anchorColumn: 0, focusRow: 0, focusColumn: 0 },
    )

    history.execute('Paste Colour to 1 screen cells', {
      type: 'project/batch',
      commands,
    })
    expect(history.project.screens[0]!.characterRam[0]).toBe(45)
    expect(history.project.screens[0]!.colourRam[0]).toBe(14)
    expect(history.status.undoLabel).toBe('Paste Colour to 1 screen cells')

    history.undo()
    expect(history.project.screens[0]!.characterRam[0]).toBe(45)
    expect(history.project.screens[0]!.colourRam[0]).toBe(9)
  })

  it('moves or modifier-copies overlapping ranges from a stable snapshot', () => {
    const createProject = () => {
      const project = createDefaultProject({ columns: 4, rows: 1 })
      project.screens[0]!.characterRam = [10, 11, 12, 13]
      project.screens[0]!.colourRam = [1, 2, 3, 4]
      return project
    }
    const source = {
      anchorRow: 0,
      anchorColumn: 1,
      focusRow: 0,
      focusColumn: 2,
    }
    const destination = {
      anchorRow: 0,
      anchorColumn: 2,
      focusRow: 0,
      focusColumn: 3,
    }

    const moveProject = createProject()
    const moveHistory = new ProjectHistory(moveProject)
    moveHistory.execute('Move 2 screen cells', {
      type: 'project/batch',
      commands: createDropSelectionCommands(
        VIC20_HARDWARE_PROFILE,
        moveProject.screens[0]!,
        'screen-0',
        4,
        1,
        source,
        destination,
        false,
        96,
      ),
    })
    expect(moveHistory.project.screens[0]!.characterRam)
      .toEqual([10, 96, 11, 12])
    expect(moveHistory.project.screens[0]!.colourRam)
      .toEqual([1, 0, 2, 3])
    moveHistory.undo()
    expect(moveHistory.project.screens[0]!.characterRam)
      .toEqual([10, 11, 12, 13])

    const copyProject = createProject()
    const copyHistory = new ProjectHistory(copyProject)
    copyHistory.execute('Copy 2 screen cells', {
      type: 'project/batch',
      commands: createDropSelectionCommands(
        VIC20_HARDWARE_PROFILE,
        copyProject.screens[0]!,
        'screen-0',
        4,
        1,
        source,
        destination,
        true,
        96,
      ),
    })
    expect(copyHistory.project.screens[0]!.characterRam)
      .toEqual([10, 11, 11, 12])
    expect(copyHistory.project.screens[0]!.colourRam)
      .toEqual([1, 2, 2, 3])
  })
})
