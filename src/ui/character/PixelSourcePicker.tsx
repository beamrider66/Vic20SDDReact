import { PIXEL_COLOUR_SOURCES } from '../../domain/colour'
import type { CharacterMode, PixelColourSource } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import { characterPreviewSourceColours } from '../../rendering/characterPreviewColours'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import { PIXEL_SOURCE_LABELS } from './characterTools'

export interface PixelSourcePickerProps {
  readonly mode: CharacterMode
  readonly selected?: PixelColourSource
  readonly characterColour: number | undefined
  readonly characterColourTitle?: string
  readonly onChange?: (source: PixelColourSource) => void
}

export function PixelSourcePicker({
  mode,
  selected,
  characterColour,
  characterColourTitle,
  onChange,
}: PixelSourcePickerProps) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const sourceColours = characterPreviewSourceColours(project, characterColour)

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
                style={{ backgroundColor: sourceColours[source] }}
                title={source === 'character'
                  ? characterColourTitle ?? (characterColour === undefined
                    ? 'No screen cell synced; CHAR colour is not part of character bitmap data'
                    : `Synced screen cell CHAR colour: ${hardware.colourNames[characterColour] ?? characterColour}`)
                  : undefined}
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
              </div>
            )
          }
          return onChange === undefined ? (
            <div
              key={source}
              className={disabled ? 'disabled' : undefined}
              title={disabled
                ? `${PIXEL_SOURCE_LABELS[source]} requires multicolour mode`
                : `Select ${PIXEL_SOURCE_LABELS[source]} as the pixel paint source`}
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
              title={disabled
                ? `${PIXEL_SOURCE_LABELS[source]} requires multicolour mode`
                : `Select ${PIXEL_SOURCE_LABELS[source]} as the pixel paint source`}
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
