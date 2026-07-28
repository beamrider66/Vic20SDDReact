import type { SetScreenCellCommand } from '../../domain/commands'

export function createFillSelectionCommands(
  screenId: string,
  cellIndices: readonly number[],
  character: number,
  characterColour: number,
  multicolour: boolean,
): readonly SetScreenCellCommand[] {
  return cellIndices.map((cellIndex) => ({
    type: 'screen/set-cell',
    screenId,
    cellIndex,
    character,
    characterColour,
    multicolour,
  }))
}
