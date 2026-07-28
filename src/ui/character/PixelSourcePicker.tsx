import { PIXEL_COLOUR_SOURCES } from '../../domain/colour'
import type { CharacterMode, PixelColourSource } from '../../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../../hardware'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import { paletteColourStyle } from '../colourStyles'
import { PIXEL_SOURCE_LABELS } from './characterTools'

export interface PixelSourcePickerProps {
  readonly mode: CharacterMode
  readonly selected?: PixelColourSource
  readonly characterColour: number
  readonly onChange?: (source: PixelColourSource) => void
  readonly onCharacterColourChange: (colour: number) => void
}

export function PixelSourcePicker({
  mode,
  selected,
  characterColour,
  onChange,
  onCharacterColourChange,
}: PixelSourcePickerProps) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours

  const sourceColour = (source: PixelColourSource): string => {
    const colourIndex = source === 'character'
      ? characterColour
      : project.registers[source]
    return palette[colourIndex] ?? '#000000'
  }

  return (
    <div className="pixel-source-chooser">
      <div className="paint-sources" aria-label="Pixel colour source">
        {PIXEL_COLOUR_SOURCES.map((source) => {
          const disabled =
            mode === 'hires' && source !== 'background' && source !== 'character'
          const content = (
            <>
              <span
                className="source-colour-swatch"
                style={{ backgroundColor: sourceColour(source) }}
              />
              {PIXEL_SOURCE_LABELS[source]}
            </>
          )
          if (source === 'character') {
            return (
              <div
                key={source}
                className={`character-source-choice${
                  selected === 'character' ? ' selected' : ''
                }`}
              >
                {onChange === undefined ? (
                  <span className="character-source-target">{content}</span>
                ) : (
                  <button
                    type="button"
                    className="character-source-target"
                    aria-label="Paint with CHAR"
                    aria-pressed={selected === 'character'}
                    title="Select CHAR as the pixel paint source"
                    onClick={() => onChange('character')}
                  >
                    {content}
                  </button>
                )}
                <select
                  aria-label="CHAR colour"
                  value={characterColour}
                  style={paletteColourStyle(palette[characterColour])}
                  onChange={(event) =>
                    onCharacterColourChange(Number(event.currentTarget.value))
                  }
                >
                  {Array.from(
                    { length: hardware.character.foregroundRange.maximum + 1 },
                    (_, colour) => (
                      <option
                        key={colour}
                        value={colour}
                        style={paletteColourStyle(palette[colour])}
                      >
                        {hardware.colourNames[colour] ?? colour}
                      </option>
                    ),
                  )}
                </select>
              </div>
            )
          }
          return onChange === undefined ? (
            <div
              key={source}
              className={disabled ? 'disabled' : undefined}
              title={disabled ? `${PIXEL_SOURCE_LABELS[source]} requires multicolour mode` : undefined}
            >
              {content}
            </div>
          ) : (
            <button
              type="button"
              key={source}
              className={selected === source ? 'selected' : undefined}
              aria-pressed={selected === source}
              disabled={disabled}
              title={disabled ? `${PIXEL_SOURCE_LABELS[source]} requires multicolour mode` : undefined}
              onClick={() => onChange(source)}
            >
              {content}
            </button>
          )
        })}
      </div>
    </div>
  )
}
