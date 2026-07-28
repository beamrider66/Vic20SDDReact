import { useState } from 'react'
import type {
  CharacterMode,
} from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import { useEditorTools } from '../../state/EditorToolsContext'
import {
  CharacterPalette,
  CharacterPixelGrid,
  PixelSourcePicker,
} from '../character'
import { HistoryControls } from '../HistoryControls'
import { VicRegisterControls } from '../VicRegisterControls'

export function CharacterPanel({ instanceId }: { readonly instanceId: string }) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const tools = useEditorTools()
  const [zoom, setZoom] = useState(28)
  const mode: CharacterMode = tools.multicolour ? 'multicolour' : 'hires'
  const characterPreviewColour =
    hardware.palette[project.target.videoStandard][tools.characterColour] ?? '#000000'

  const changeMode = (nextMode: CharacterMode) => {
    tools.setMulticolour(nextMode === 'multicolour')
    if (
      nextMode === 'hires' &&
      tools.pixelSource !== 'background' &&
      tools.pixelSource !== 'character'
    ) {
      tools.setPixelSource('character')
    }
  }

  return (
    <section className="workspace-panel character-panel" data-panel-instance={instanceId}>
      <header className="panel-heading compact">
        <div>
          <p className="eyebrow">Instance-local view</p>
          <h2>Character editor</h2>
        </div>
        <span className="revision">Character {tools.characterIndex}</span>
      </header>

      <div className="character-editor-toolbar">
        <label>
          <span>Character</span>
          <input
            type="number"
            min="0"
            max={hardware.character.count - 1}
            value={tools.characterIndex}
            onChange={(event) => {
              const value = Number(event.currentTarget.value)
              if (Number.isInteger(value) && value >= 0 && value < hardware.character.count) {
                tools.setCharacterIndex(value)
              }
            }}
          />
        </label>
        <label>
          <span>Mode</span>
          <select
            value={mode}
            onChange={(event) => changeMode(event.currentTarget.value as CharacterMode)}
          >
            <option value="hires">Hires</option>
            <option value="multicolour">Multicolour</option>
          </select>
        </label>
        <label>
          <span>Preview CHAR</span>
          <div className="register-select-row">
            <span
              className="register-swatch"
              style={{ backgroundColor: characterPreviewColour }}
              aria-hidden="true"
            />
            <select
              value={tools.characterColour}
              onChange={(event) =>
                tools.setCharacterColour(Number(event.currentTarget.value))
              }
            >
              {Array.from(
                { length: hardware.character.foregroundRange.maximum + 1 },
                (_, value) => <option key={value}>{value}</option>,
              )}
            </select>
          </div>
        </label>
        <label className="zoom-control">
          <span>Zoom {zoom}px</span>
          <input
            type="range"
            min="12"
            max="48"
            value={zoom}
            onChange={(event) => setZoom(Number(event.currentTarget.value))}
          />
        </label>
      </div>

      <CharacterPalette mode={mode} />
      {tools.characterColour === project.registers.background && (
        <p className="colour-collision-warning" role="status">
          CHAR and BG are the same colour, so the character shapes are hidden.
        </p>
      )}

      <PixelSourcePicker
        mode={mode}
        selected={tools.pixelSource}
        characterColour={tools.characterColour}
        onChange={tools.setPixelSource}
      />
      <CharacterPixelGrid
        characterIndex={tools.characterIndex}
        mode={mode}
        source={tools.pixelSource}
        characterColour={tools.characterColour}
        pixelSize={zoom}
      />

      <p className="panel-hint">
        Character selection, mode, preview CHAR colour, paint source, and zoom
        belong to this panel instance. Bitmap bytes and VIC registers are shared.
      </p>
      <VicRegisterControls />
      <HistoryControls />
    </section>
  )
}
