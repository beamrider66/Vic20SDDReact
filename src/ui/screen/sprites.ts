import type { SetScreenCellCommand } from '../../domain/commands'
import type { ScreenAffects } from './affects'
import { screenAttributesForAffects } from './affects'
import { normalizeScreenSelection, type ScreenSelection } from './selection'

export type SpriteLayoutDirection = 'rows' | 'columns'

export function createSpriteLayoutCommands(
  screenId: string,
  screenColumns: number,
  selection: ScreenSelection,
  firstCharacter: number,
  characterCount: number,
  characterColour: number,
  multicolour: boolean,
  affects: ScreenAffects,
  direction: SpriteLayoutDirection,
): readonly SetScreenCellCommand[] {
  if (!Number.isInteger(characterCount) || characterCount < 1) {
    throw new RangeError('Character count must be a positive integer')
  }

  const bounds = normalizeScreenSelection(selection)
  const commands: SetScreenCellCommand[] = []
  let offset = 0
  const append = (row: number, column: number) => {
    commands.push({
      type: 'screen/set-cell',
      screenId,
      cellIndex: row * screenColumns + column,
      character: ((firstCharacter + offset) % characterCount + characterCount) % characterCount,
      ...screenAttributesForAffects(
        { ...affects, character: false },
        { character: firstCharacter, characterColour, multicolour },
      ),
    })
    offset += 1
  }

  if (direction === 'rows') {
    for (let row = bounds.firstRow; row <= bounds.lastRow; row += 1) {
      for (let column = bounds.firstColumn; column <= bounds.lastColumn; column += 1) {
        append(row, column)
      }
    }
  } else {
    for (let column = bounds.firstColumn; column <= bounds.lastColumn; column += 1) {
      for (let row = bounds.firstRow; row <= bounds.lastRow; row += 1) {
        append(row, column)
      }
    }
  }

  return commands
}
