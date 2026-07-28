import { useState } from 'react'
import type {
  CharacterMode,
  PixelColourSource,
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

export function CharacterPanel({ instanceId }: { readonly instanceId: string }) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const tools = useEditorTools()
  const [zoom, setZoom] = useState(28)
  const [syncToScreen, setSyncToScreen] = useState(true)
  const [localCharacterIndex, setLocalCharacterIndex] = useState(tools.characterIndex)
  const [localCharacterColour, setLocalCharacterColour] = useState(
    tools.characterColour,
  )
  const [localMulticolour, setLocalMulticolour] = useState(tools.multicolour)
  const [pixelSource, setPixelSource] =
    useState<PixelColourSource>('character')
  const characterIndex = syncToScreen
    ? tools.characterIndex
    : localCharacterIndex
  const characterColour = syncToScreen
    ? tools.characterColour
    : localCharacterColour
  const multicolour = syncToScreen ? tools.multicolour : localMulticolour
  const mode: CharacterMode = multicolour ? 'multicolour' : 'hires'

  const changeCharacterIndex = (value: number) => {
    if (syncToScreen) {
      tools.setCharacterIndex(value)
    } else {
      setLocalCharacterIndex(value)
    }
  }

  const changeCharacterColour = (value: number) => {
    if (syncToScreen) {
      tools.setCharacterColour(value)
    } else {
      setLocalCharacterColour(value)
    }
  }

  const changeMode = (nextMode: CharacterMode) => {
    const nextMulticolour = nextMode === 'multicolour'
    if (syncToScreen) {
      tools.setMulticolour(nextMulticolour)
    } else {
      setLocalMulticolour(nextMulticolour)
    }
    if (
      nextMode === 'hires' &&
      pixelSource !== 'background' &&
      pixelSource !== 'character'
    ) {
      setPixelSource('character')
    }
  }

  const changeSync = (checked: boolean) => {
    if (!checked) {
      setLocalCharacterIndex(tools.characterIndex)
      setLocalCharacterColour(tools.characterColour)
      setLocalMulticolour(tools.multicolour)
    }
    setSyncToScreen(checked)
  }

  return (
    <section className="workspace-panel character-panel" data-panel-instance={instanceId}>
      <header className="panel-heading compact">
        <div>
          <p className="eyebrow">Instance-local view</p>
          <h2>Character editor</h2>
        </div>
        <span className="revision">Character {characterIndex}</span>
      </header>

      <div className="character-editor-toolbar">
        <label className="checkbox-control sync-control">
          <input
            type="checkbox"
            checked={syncToScreen}
            onChange={(event) => changeSync(event.currentTarget.checked)}
          />
          <span>Sync to screen</span>
        </label>
        <label>
          <span>Character</span>
          <input
            type="number"
            min="0"
            max={hardware.character.count - 1}
            value={characterIndex}
            onChange={(event) => {
              const value = Number(event.currentTarget.value)
              if (Number.isInteger(value) && value >= 0 && value < hardware.character.count) {
                changeCharacterIndex(value)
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

      <PixelSourcePicker
        mode={mode}
        selected={pixelSource}
        characterColour={characterColour}
        onChange={setPixelSource}
        onCharacterColourChange={changeCharacterColour}
      />
      {characterColour === project.registers.background && (
        <p className="colour-collision-warning" role="status">
          CHAR and BG are the same colour, so the character shapes are hidden.
        </p>
      )}
      <CharacterPixelGrid
        characterIndex={characterIndex}
        mode={mode}
        source={pixelSource}
        characterColour={characterColour}
        pixelSize={zoom}
      />

      <h3 className="panel-subheading">Character set</h3>
      <CharacterPalette
        mode={mode}
        characterColour={characterColour}
        selectedIndex={characterIndex}
        onSelect={changeCharacterIndex}
      />

      <p className="panel-hint">
        With sync enabled, Pick in the Screen document selects the character,
        CHAR colour, and mode here. Disable sync to inspect another character
        independently. Bitmap bytes remain shared.
      </p>
      <HistoryControls />
    </section>
  )
}
