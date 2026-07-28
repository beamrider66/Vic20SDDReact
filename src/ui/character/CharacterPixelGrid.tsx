import type { CSSProperties } from 'react'
import { characterPixelSource } from '../../domain/colour'
import type { CharacterMode, PixelColourSource } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { PIXEL_SOURCE_LABELS } from './characterTools'

export interface CharacterPixelGridProps {
  readonly characterIndex: number
  readonly mode: CharacterMode
  readonly source: PixelColourSource
  readonly characterColour: number
  readonly pixelSize: number
  readonly compact?: boolean
}

export function CharacterPixelGrid({
  characterIndex,
  mode,
  source,
  characterColour,
  pixelSize,
  compact = false,
}: CharacterPixelGridProps) {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const character = project.characters[characterIndex]
  const palette = hardware.palette[project.target.videoStandard]
  const columns = mode === 'hires'
    ? hardware.character.width
    : hardware.character.width / 2

  if (character === undefined) {
    return <p>Character {characterIndex} is unavailable.</p>
  }

  const sourceColour = (pixelSource: PixelColourSource): string => {
    const colourIndex = pixelSource === 'character'
      ? characterColour
      : project.registers[pixelSource]
    return palette[colourIndex] ?? '#000000'
  }

  return (
    <div className={`character-canvas-frame${compact ? ' compact' : ''}`}>
      <div
        className={`character-pixel-grid ${mode}`}
        style={{
          '--pixel-size': `${pixelSize}px`,
          '--pixel-columns': columns,
        } as CSSProperties}
      >
        {character.rows.flatMap((rowValue, row) =>
          Array.from({ length: columns }, (_, column) => {
            const pixelSource = characterPixelSource(
              hardware,
              rowValue,
              column,
              mode,
            )
            return (
              <button
                type="button"
                key={`${row}-${column}`}
                aria-label={`Row ${row}, column ${column}: ${PIXEL_SOURCE_LABELS[pixelSource]}`}
                title={`${PIXEL_SOURCE_LABELS[pixelSource]} — paint ${PIXEL_SOURCE_LABELS[source]}`}
                style={{ backgroundColor: sourceColour(pixelSource) }}
                onClick={() => session.execute(
                  `Paint character ${characterIndex}`,
                  {
                    type: 'character/paint-pixel',
                    characterIndex,
                    row,
                    column,
                    mode,
                    source,
                  },
                )}
              />
            )
          }),
        )}
      </div>
    </div>
  )
}
