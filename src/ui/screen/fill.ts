import type { SetScreenCellCommand } from '../../domain/commands'
import {
  screenAttributesForAffects,
  type ScreenAffects,
} from './affects'

export function createFillSelectionCommands(
  screenId: string,
  cellIndices: readonly number[],
  character: number,
  characterColour: number,
  multicolour: boolean,
  affects: ScreenAffects,
): readonly SetScreenCellCommand[] {
  return cellIndices.map((cellIndex) => ({
    type: 'screen/set-cell',
    screenId,
    cellIndex,
    ...screenAttributesForAffects(affects, {
      character,
      characterColour,
      multicolour,
    }),
  }))
}

export function createClearSelectionCommands(
  screenId: string,
  cellIndices: readonly number[],
  backgroundCharacter: number,
): readonly SetScreenCellCommand[] {
  return cellIndices.map((cellIndex) => ({
    type: 'screen/set-cell',
    screenId,
    cellIndex,
    character: backgroundCharacter,
  }))
}
