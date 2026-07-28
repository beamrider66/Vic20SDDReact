import { PIXEL_COLOUR_SOURCES } from '../../domain/colour'
import type { CharacterMode, PixelColourSource } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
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
  const palette = hardware.palette[project.target.videoStandard]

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
              <span style={{ backgroundColor: sourceColour(source) }} />
              {PIXEL_SOURCE_LABELS[source]}
            </>
          )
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
      <label className="character-source-colour">
        <span>CHAR colour</span>
        <span className="global-register-input">
          {onChange === undefined ? (
            <span
              className="register-swatch"
              style={{ backgroundColor: sourceColour('character') }}
              aria-hidden="true"
            />
          ) : (
            <button
              type="button"
              className="register-swatch colour-source-swatch"
              style={{ backgroundColor: sourceColour('character') }}
              aria-label="Paint with CHAR"
              aria-pressed={selected === 'character'}
              title="Select CHAR as the pixel paint source"
              onClick={() => onChange('character')}
            />
          )}
          <select
            value={characterColour}
            onChange={(event) =>
              onCharacterColourChange(Number(event.currentTarget.value))
            }
          >
            {Array.from(
              { length: hardware.character.foregroundRange.maximum + 1 },
              (_, colour) => <option key={colour}>{colour}</option>,
            )}
          </select>
        </span>
      </label>
    </div>
  )
}
