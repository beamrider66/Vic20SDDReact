import { describe, expect, it } from 'vitest'
import { VIC20_HARDWARE_PROFILE } from '../../src/hardware'
import { ProjectHistory } from '../../src/domain/history'
import { createDefaultProject } from '../../src/domain/project'
import {
  copyScreenSelection,
  createCutSelectionCommands,
  createPasteSelectionCommands,
  type ScreenClipboard,
} from '../../src/ui/screen/clipboard'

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

  it('cuts every selected cell back to a hardware-safe blank', () => {
    expect(createCutSelectionCommands('screen-0', 3, selection)).toEqual(
      [1, 2, 4, 5].map((cellIndex) => ({
        type: 'screen/set-cell',
        screenId: 'screen-0',
        cellIndex,
        character: 32,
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
      'all',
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

  it('creates property-only MC and Colours paste commands', () => {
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
      clipboard, 'mc', 'screen-0', 2, 2, destination,
    )[0]).toEqual({
      type: 'screen/set-cell',
      screenId: 'screen-0',
      cellIndex: 0,
      multicolour: true,
    })
    expect(createPasteSelectionCommands(
      clipboard, 'colours', 'screen-0', 2, 2, destination,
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
      'colours',
      'screen-0',
      1,
      1,
      { anchorRow: 0, anchorColumn: 0, focusRow: 0, focusColumn: 0 },
    )

    history.execute('Paste Colors to 1 screen cells', {
      type: 'project/batch',
      commands,
    })
    expect(history.project.screens[0]!.characterRam[0]).toBe(45)
    expect(history.project.screens[0]!.colourRam[0]).toBe(14)
    expect(history.status.undoLabel).toBe('Paste Colors to 1 screen cells')

    history.undo()
    expect(history.project.screens[0]!.characterRam[0]).toBe(45)
    expect(history.project.screens[0]!.colourRam[0]).toBe(9)
  })
})
