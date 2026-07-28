import { useMemo } from 'react'
import { characterPixelSource } from '../../domain/colour'
import type {
  CharacterMode,
  PixelColourSource,
} from '../../domain/types'
import {
  getHardwarePalette,
  getHardwareProfile,
  type HardwareProfile,
} from '../../hardware'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import {
  characterDiffersFromRom,
  formatPetsciiForScreenCode,
  originalCharacterRows,
  summarizeCharacterUsage,
  type CharacterRowSelectionModifiers,
} from './characterListModel'

export interface CharacterListProps {
  readonly mode: CharacterMode
  readonly characterColour: number
  readonly focusedIndex: number
  readonly selectedIndices: ReadonlySet<number>
  readonly onSelect: (
    index: number,
    modifiers: CharacterRowSelectionModifiers,
  ) => void
  readonly onOpenContextMenu: (request: {
    readonly characterIndex: number
    readonly ownerDocument: Document
    readonly x: number
    readonly y: number
  }) => void
}

function CharacterGlyph({
  rows,
  mode,
  hardware,
  sourceColours,
}: {
  readonly rows: readonly number[]
  readonly mode: CharacterMode
  readonly hardware: HardwareProfile
  readonly sourceColours: Readonly<Record<PixelColourSource, string>>
}) {
  const pixelWidth = mode === 'multicolour' ? 2 : 1
  const pixelColumns = hardware.character.width / pixelWidth
  const paths = new Map<PixelColourSource, string[]>()

  rows.forEach((rowValue, row) => {
    for (let column = 0; column < pixelColumns; column += 1) {
      const source = characterPixelSource(hardware, rowValue, column, mode)
      const commands = paths.get(source) ?? []
      commands.push(
        `M${column * pixelWidth} ${row}h${pixelWidth}v1h-${pixelWidth}z`,
      )
      paths.set(source, commands)
    }
  })

  return (
    <svg
      className="character-list-glyph"
      viewBox={`0 0 ${hardware.character.width} ${rows.length}`}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {Array.from(paths, ([source, commands]) => (
        <path
          key={source}
          d={commands.join('')}
          fill={sourceColours[source]}
        />
      ))}
    </svg>
  )
}

export function CharacterList({
  mode,
  characterColour,
  focusedIndex,
  selectedIndices,
  onSelect,
  onOpenContextMenu,
}: CharacterListProps) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours
  const sourceColours: Readonly<Record<PixelColourSource, string>> = {
    background: palette[project.registers.background] ?? '#000000',
    border: palette[project.registers.border] ?? '#000000',
    character: palette[characterColour] ?? '#000000',
    auxiliary: palette[project.registers.auxiliary] ?? '#000000',
  }
  const usage = useMemo(() => summarizeCharacterUsage(project), [project])

  return (
    <div className="character-list-frame">
      <table
        className="character-list-table"
        role="grid"
        aria-label="Character list"
      >
        <thead>
          <tr>
            <th scope="col">Index</th>
            <th scope="col">Original</th>
            <th scope="col">PETSCII</th>
            <th scope="col">Modified</th>
            <th scope="col" title="Occurrences across all project screens">Count</th>
          </tr>
        </thead>
        <tbody>
          {project.characters.map((character, characterIndex) => {
            const rowUsage = usage[characterIndex]
            const modified = characterDiffersFromRom(project, characterIndex)
            const selected = selectedIndices.has(characterIndex)
            const focused = characterIndex === focusedIndex
            return (
              <tr
                key={characterIndex}
                className={`${selected ? 'selected' : ''}${focused ? ' focused' : ''}`.trim() || undefined}
                aria-selected={selected}
                aria-haspopup="menu"
                tabIndex={focused ? 0 : -1}
                onClick={(event) => onSelect(characterIndex, event)}
                onContextMenu={(event) => {
                  event.preventDefault()
                  const bounds = event.currentTarget.getBoundingClientRect()
                  onOpenContextMenu({
                    characterIndex,
                    ownerDocument: event.currentTarget.ownerDocument,
                    x: event.clientX || bounds.left + bounds.width / 2,
                    y: event.clientY || bounds.top + bounds.height,
                  })
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(characterIndex, event)
                  }
                }}
              >
                <th scope="row">{characterIndex}</th>
                <td>
                  <CharacterGlyph
                    rows={originalCharacterRows(
                      characterIndex,
                      project.target.characterHeight,
                    )}
                    mode={mode}
                    hardware={hardware}
                    sourceColours={sourceColours}
                  />
                </td>
                <td>{formatPetsciiForScreenCode(characterIndex)}</td>
                <td className={modified ? 'modified' : undefined}>
                  <CharacterGlyph
                    rows={character.rows}
                    mode={mode}
                    hardware={hardware}
                    sourceColours={sourceColours}
                  />
                  {modified ? (
                    <span className="character-modified-marker" title="Modified from ROM">
                      •
                    </span>
                  ) : null}
                </td>
                <td>{rowUsage ?? 0}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
