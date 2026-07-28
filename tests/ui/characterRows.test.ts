import { describe, expect, it } from 'vitest'
import { ProjectHistory } from '../../src/domain/history'
import { createDefaultProject } from '../../src/domain/project'
import {
  copyCharacterRows,
  createPasteCharacterRowsCommands,
  createSwapCharacterPairCommands,
} from '../../src/ui/character/characterRows'

const firstBitmap = [1, 2, 3, 4, 5, 6, 7, 8]
const secondBitmap = [8, 7, 6, 5, 4, 3, 2, 1]

function preparedHistory() {
  const history = new ProjectHistory(
    createDefaultProject({ columns: 2, rows: 1, characterTemplate: 'blank' }),
  )
  history.execute('Prepare character rows', {
    type: 'project/batch',
    commands: [
      { type: 'character/replace-bitmap', characterIndex: 1, rows: firstBitmap },
      { type: 'character/replace-bitmap', characterIndex: 3, rows: secondBitmap },
      { type: 'screen/set-cell', screenId: 'screen-0', cellIndex: 0, character: 1 },
      { type: 'screen/set-cell', screenId: 'screen-0', cellIndex: 1, character: 3 },
    ],
  })
  return history
}

describe('bulk character row operations', () => {
  it('copies selected rows in character-index order', () => {
    const history = preparedHistory()

    expect(copyCharacterRows(history.project, new Set([3, 1])))
      .toEqual([
        { sourceIndex: 1, rows: firstBitmap },
        { sourceIndex: 3, rows: secondBitmap },
      ])
  })

  it('pastes copied rows consecutively from the focused target', () => {
    const history = preparedHistory()
    const clipboard = copyCharacterRows(history.project, new Set([3, 1]))

    history.execute('Paste rows', {
      type: 'project/batch',
      commands: createPasteCharacterRowsCommands(
        history.project,
        clipboard,
        10,
        false,
      ),
    })

    expect(history.project.characters[10]!.rows).toEqual(firstBitmap)
    expect(history.project.characters[11]!.rows).toEqual(secondBitmap)
    expect(history.project.screens[0]!.characterRam).toEqual([1, 3])
  })

  it('smart paste relocates matching screen references with the bitmap data', () => {
    const history = preparedHistory()
    const clipboard = copyCharacterRows(history.project, new Set([1]))

    history.execute('Smart paste rows', {
      type: 'project/batch',
      commands: createPasteCharacterRowsCommands(
        history.project,
        clipboard,
        9,
        true,
      ),
    })

    expect(history.project.characters[9]!.rows).toEqual(firstBitmap)
    expect(history.project.screens[0]!.characterRam).toEqual([9, 3])
    history.undo()
    expect(history.project.characters[9]!.rows).toEqual(Array(8).fill(0))
    expect(history.project.screens[0]!.characterRam).toEqual([1, 3])
  })

  it('smart pair swap preserves screen output by also exchanging references', () => {
    const history = preparedHistory()

    history.execute('Smart pair swap', {
      type: 'project/batch',
      commands: createSwapCharacterPairCommands(
        history.project,
        new Set([3, 1]),
        true,
      ),
    })

    expect(history.project.characters[1]!.rows).toEqual(secondBitmap)
    expect(history.project.characters[3]!.rows).toEqual(firstBitmap)
    expect(history.project.screens[0]!.characterRam).toEqual([3, 1])
  })

  it('rejects pair operations unless exactly two rows are selected', () => {
    const history = preparedHistory()

    expect(() => createSwapCharacterPairCommands(
      history.project,
      new Set([1]),
      false,
    )).toThrow('requires exactly two rows')
  })
})
