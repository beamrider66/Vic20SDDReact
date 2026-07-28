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
  type CharacterPreviewMode,
  type CharacterRowSelectionModifiers,
} from './characterListModel'

export interface CharacterListProps {
  readonly focusedIndex: number
  readonly selectedIndices: ReadonlySet<number>
  readonly previewModes: ReadonlyMap<number, CharacterPreviewMode>
  readonly onSelect: (
    index: number,
    modifiers: CharacterRowSelectionModifiers,
  ) => void
  readonly onMulticolourPreviewChange: (
    index: number,
    multicolour: boolean,
  ) => void
}

function MulticolourPreviewCheckbox({
  characterIndex,
  mode,
  affectedRowCount,
  onChange,
}: {
  readonly characterIndex: number
  readonly mode: CharacterPreviewMode
  readonly affectedRowCount: number
  readonly onChange: (multicolour: boolean) => void
}) {
  const checkboxRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (checkboxRef.current !== null) {
      checkboxRef.current.indeterminate = mode === 'mixed'
    }
  }, [mode])

  return (
    <input
      ref={checkboxRef}
      type="checkbox"
      aria-label={`Character ${characterIndex} multicolour preview`}
      title={mode === 'mixed'
        ? `Mixed Hires and MC use; click to update ${affectedRowCount} selected preview${affectedRowCount === 1 ? '' : 's'}`
        : `Transient MC preview for ${affectedRowCount} row${affectedRowCount === 1 ? '' : 's'}; not a character attribute`}
      checked={mode === 'multicolour'}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
  )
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
  focusedIndex,
  selectedIndices,
  previewModes,
  onSelect,
  onMulticolourPreviewChange,
}: CharacterListProps) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const usage = useMemo(() => summarizeCharacterUsage(project), [project])
  const sourceColours = useMemo(
    () => characterPreviewSourceColours(project, undefined),
    [project],
  )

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
            <th scope="col" title="Transient Hires/MC preview interpretation">MC</th>
          </tr>
        </thead>
        <tbody>
          {project.characters.map((character, characterIndex) => {
            const rowUsage = usage[characterIndex]
            const modified = characterDiffersFromRom(project, characterIndex)
            const selected = selectedIndices.has(characterIndex)
            const focused = characterIndex === focusedIndex
            const previewMode = previewModes.get(characterIndex) ?? 'hires'
            const glyphMode: CharacterMode = previewMode === 'multicolour'
              ? 'multicolour'
              : 'hires'
            return (
              <tr
                key={characterIndex}
                className={`${selected ? 'selected' : ''}${focused ? ' focused' : ''}`.trim() || undefined}
                aria-selected={selected}
                tabIndex={focused ? 0 : -1}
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
                  <CharacterGlyph
                    rows={originalCharacterRows(
                      characterIndex,
                      project.target.characterHeight,
                    )}
                    mode={glyphMode}
                    hardware={hardware}
                    sourceColours={sourceColours}
                  />
                </td>
                <td>{formatPetsciiForScreenCode(characterIndex)}</td>
                <td className={modified ? 'modified' : undefined}>
                  <CharacterGlyph
                    rows={character.rows}
                    mode={glyphMode}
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
                <td>
                  <MulticolourPreviewCheckbox
                    characterIndex={characterIndex}
                    mode={previewMode}
                    affectedRowCount={selected ? selectedIndices.size : 1}
                    onChange={(nextMulticolour) =>
                      onMulticolourPreviewChange(characterIndex, nextMulticolour)
                    }
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
