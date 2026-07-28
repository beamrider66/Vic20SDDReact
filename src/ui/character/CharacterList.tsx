import { useEffect, useMemo, useRef } from 'react'
import { characterPixelSource } from '../../domain/colour'
import type {
  CharacterMode,
  PixelColourSource,
} from '../../domain/types'
import {
  getHardwareProfile,
  type HardwareProfile,
} from '../../hardware'
import { characterPreviewSourceColours } from '../../rendering/characterPreviewColours'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import {
  characterDiffersFromRom,
  formatPetsciiForScreenCode,
  originalCharacterRows,
  summarizeCharacterUsage,
  type CharacterRowSelectionModifiers,
} from './characterListModel'

export interface CharacterListProps {
  readonly focusedIndex: number
  readonly selectedIndices: ReadonlySet<number>
  readonly onSelect: (
    index: number,
    modifiers: CharacterRowSelectionModifiers,
  ) => void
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

function CharacterPreviewPair({
  label,
  rows,
  hardware,
  sourceColours,
}: {
  readonly label: string
  readonly rows: readonly number[]
  readonly hardware: HardwareProfile
  readonly sourceColours: Readonly<Record<PixelColourSource, string>>
}) {
  return (
    <div
      className="character-preview-pair"
      aria-label={`${label} Hires and multicolour previews`}
    >
      <span title={`${label} Hires`}>
        <CharacterGlyph
          rows={rows}
          mode="hires"
          hardware={hardware}
          sourceColours={sourceColours}
        />
      </span>
      <span title={`${label} multicolour`}>
        <CharacterGlyph
          rows={rows}
          mode="multicolour"
          hardware={hardware}
          sourceColours={sourceColours}
        />
      </span>
    </div>
  )
}

export function CharacterList({
  focusedIndex,
  selectedIndices,
  onSelect,
}: CharacterListProps) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const usage = useMemo(() => summarizeCharacterUsage(project), [project])
  const sourceColours = useMemo(
    () => characterPreviewSourceColours(project, undefined),
    [project],
  )
  const frameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    frameRef.current
      ?.querySelector<HTMLElement>(`[data-character-index="${focusedIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [focusedIndex])

  return (
    <div ref={frameRef} className="character-list-frame">
      <table
        className="character-list-table"
        role="grid"
        aria-label="Character list"
      >
        <thead>
          <tr>
            <th scope="col">Index</th>
            <th scope="col">
              Original <small>H / MC</small>
            </th>
            <th scope="col">PETSCII</th>
            <th scope="col">
              Modified <small>H / MC</small>
            </th>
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
                data-character-index={characterIndex}
                className={`${selected ? 'selected' : ''}${focused ? ' focused' : ''}`.trim() || undefined}
                aria-selected={selected}
                tabIndex={focused ? 0 : -1}
                title={`Character ${characterIndex}; Ctrl/Cmd-click toggles and Shift-click extends the selection`}
                onClick={(event) => onSelect(characterIndex, event)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(characterIndex, event)
                  }
                }}
              >
                <th scope="row">{characterIndex}</th>
                <td>
                  <CharacterPreviewPair
                    label="Original"
                    rows={originalCharacterRows(
                      characterIndex,
                      project.target.characterHeight,
                    )}
                    hardware={hardware}
                    sourceColours={sourceColours}
                  />
                </td>
                <td>{formatPetsciiForScreenCode(characterIndex)}</td>
                <td className={modified ? 'modified' : undefined}>
                  <CharacterPreviewPair
                    label="Modified"
                    rows={character.rows}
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
