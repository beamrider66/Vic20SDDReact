import { useState } from 'react'
import type { PixelColourSource } from '../../domain/types'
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
  const mode = multicolour ? 'multicolour' : 'hires'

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

  const changeMulticolour = (nextMulticolour: boolean) => {
    if (syncToScreen) {
      tools.setMulticolour(nextMulticolour)
    } else {
      setLocalMulticolour(nextMulticolour)
    }
    if (
      !nextMulticolour &&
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
      <div className="character-editor-toolbar">
        <label className="checkbox-control">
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
        <label className="checkbox-control">
          <input
            type="checkbox"
            checked={multicolour}
            onChange={(event) =>
              changeMulticolour(event.currentTarget.checked)
            }
          />
          <span>Multicolour</span>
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
        pixelSize={28}
      />

      <h3 className="panel-subheading">Character set</h3>
      <CharacterPalette
        mode={mode}
        characterColour={characterColour}
        selectedIndex={characterIndex}
        onSelect={changeCharacterIndex}
      />

      <p className="panel-hint">
        With sync enabled, the focused anchor cell in the Screen document selects
        the character, CHAR colour, and mode here. The character-set palette
        remains available for single- and multi-cell selections. Disable sync to
        inspect another character independently. Bitmap bytes remain shared.
      </p>
      <HistoryControls />
    </section>
  )
}
