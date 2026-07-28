import {
  swapMulticolourSelectors,
  transformCharacterBitmap,
} from '../../domain/characterOperations'
import type { ProjectCommand } from '../../domain/commands'
import type { ProjectSnapshot } from '../../domain/types'
import { originalCharacterRows } from './characterListModel'

export interface CharacterRowsClipboardEntry {
  readonly sourceIndex: number
  readonly rows: readonly number[]
}

export type SimpleCharacterRowsOperation = 'clear' | 'invert' | 'revert'

function sortedValidIndices(
  project: ProjectSnapshot,
  selectedIndices: ReadonlySet<number>,
): number[] {
  return [...selectedIndices]
    .filter((index) => index >= 0 && index < project.characters.length)
    .sort((left, right) => left - right)
}

export function copyCharacterRows(
  project: ProjectSnapshot,
  selectedIndices: ReadonlySet<number>,
): readonly CharacterRowsClipboardEntry[] {
  return sortedValidIndices(project, selectedIndices).map((sourceIndex) => ({
    sourceIndex,
    rows: [...(project.characters[sourceIndex]?.rows ?? [])],
  }))
}

export function createSimpleCharacterRowsCommands(
  project: ProjectSnapshot,
  selectedIndices: ReadonlySet<number>,
  operation: SimpleCharacterRowsOperation,
): readonly ProjectCommand[] {
  return sortedValidIndices(project, selectedIndices).map((characterIndex) => {
    const rows = project.characters[characterIndex]?.rows ?? []
    return {
      type: 'character/replace-bitmap' as const,
      characterIndex,
      rows: operation === 'revert'
        ? originalCharacterRows(characterIndex, project.target.characterHeight)
        : transformCharacterBitmap(rows, operation, 'hires'),
    }
  })
}

export function createPasteCharacterRowsCommands(
  project: ProjectSnapshot,
  clipboard: readonly CharacterRowsClipboardEntry[],
  firstTargetIndex: number,
  relocateScreenReferences: boolean,
): readonly ProjectCommand[] {
  if (
    !Number.isInteger(firstTargetIndex) ||
    firstTargetIndex < 0 ||
    firstTargetIndex >= project.characters.length
  ) {
    throw new RangeError('The first paste target must be a valid character row')
  }
  const pasted = clipboard.slice(
    0,
    Math.max(0, project.characters.length - firstTargetIndex),
  )
  if (pasted.some((entry) => entry.rows.length !== project.target.characterHeight)) {
    throw new RangeError(
      `Copied rows must contain ${project.target.characterHeight} bytes per character`,
    )
  }
  const commands: ProjectCommand[] = pasted.map((entry, offset) => ({
    type: 'character/replace-bitmap',
    characterIndex: firstTargetIndex + offset,
    rows: entry.rows,
  }))
  if (relocateScreenReferences) {
    commands.push({
      type: 'screen/remap-characters',
      mappings: pasted
        .map((entry, offset) => ({
          source: entry.sourceIndex,
          target: firstTargetIndex + offset,
        }))
        .filter(({ source, target }) => source !== target),
    })
  }
  return commands
}

export function createSwapCharacterPairCommands(
  project: ProjectSnapshot,
  selectedIndices: ReadonlySet<number>,
  relocateScreenReferences: boolean,
): readonly ProjectCommand[] {
  const pair = sortedValidIndices(project, selectedIndices)
  if (pair.length !== 2) {
    throw new RangeError('A character pair operation requires exactly two rows')
  }
  const first = pair[0]!
  const second = pair[1]!
  const commands: ProjectCommand[] = [
    {
      type: 'character/replace-bitmap',
      characterIndex: first,
      rows: [...project.characters[second]!.rows],
    },
    {
      type: 'character/replace-bitmap',
      characterIndex: second,
      rows: [...project.characters[first]!.rows],
    },
  ]
  if (relocateScreenReferences) {
    commands.push({
      type: 'screen/remap-characters',
      mappings: [
        { source: first, target: second },
        { source: second, target: first },
      ],
    })
  }
  return commands
}

export function createSwapMulticolourRowsCommands(
  project: ProjectSnapshot,
  selectedIndices: ReadonlySet<number>,
  firstSelector: number,
  secondSelector: number,
): readonly ProjectCommand[] {
  return sortedValidIndices(project, selectedIndices).map((characterIndex) => ({
    type: 'character/replace-bitmap',
    characterIndex,
    rows: swapMulticolourSelectors(
      project.characters[characterIndex]?.rows ?? [],
      firstSelector,
      secondSelector,
    ),
  }))
}
