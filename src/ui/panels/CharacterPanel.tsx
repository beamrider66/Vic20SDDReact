import { useEffect, useId, useRef, useState } from 'react'
import {
  transformCharacterBitmap,
  type CharacterBitmapOperation,
} from '../../domain/characterOperations'
import type { PixelColourSource } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { useEditorTools } from '../../state/EditorToolsContext'
import {
  CharacterPalette,
  CharacterList,
  CharacterOperationsPanel,
  CharacterPixelGrid,
  originalCharacterRows,
  PixelSourcePicker,
  updateCharacterRowSelection,
  type CharacterRowSelectionModifiers,
} from '../character'

export function CharacterPanel({
  instanceId,
  canSyncToScreen,
}: {
  readonly instanceId: string
  readonly canSyncToScreen: boolean
}) {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const tools = useEditorTools()
  const [syncToScreen, setSyncToScreen] = useState(canSyncToScreen)
  const [localCharacterIndex, setLocalCharacterIndex] = useState(tools.characterIndex)
  const [localCharacterColour, setLocalCharacterColour] = useState(
    tools.characterColour,
  )
  const [localMulticolour, setLocalMulticolour] = useState(tools.multicolour)
  const [pixelSource, setPixelSource] =
    useState<PixelColourSource>('character')
  const [characterSetView, setCharacterSetView] = useState<'grid' | 'list'>('grid')
  const [characterClipboard, setCharacterClipboard] = useState<readonly number[]>()
  const [showCharacterGrid, setShowCharacterGrid] = useState(true)
  const [selectedCharacterIndices, setSelectedCharacterIndices] =
    useState<ReadonlySet<number>>(() => new Set([tools.characterIndex]))
  const characterSetTabsId = useId()
  const synchronized = canSyncToScreen && syncToScreen
  const characterIndex = synchronized
    ? tools.characterIndex
    : localCharacterIndex
  const characterColour = synchronized
    ? tools.characterColour
    : localCharacterColour
  const multicolour = synchronized ? tools.multicolour : localMulticolour
  const mode = multicolour ? 'multicolour' : 'hires'
  const characterRows = project.characters[characterIndex]?.rows ?? []
  const previousCharacterIndexRef = useRef(characterIndex)

  useEffect(() => {
    if (previousCharacterIndexRef.current === characterIndex) {
      return
    }
    previousCharacterIndexRef.current = characterIndex
    setSelectedCharacterIndices((current) =>
      current.has(characterIndex) ? current : new Set([characterIndex]),
    )
  }, [characterIndex])

  const changeCharacterIndex = (value: number) => {
    if (synchronized) {
      tools.setCharacterIndex(value)
    } else {
      setLocalCharacterIndex(value)
    }
  }

  const selectOnlyCharacter = (value: number) => {
    setSelectedCharacterIndices(new Set([value]))
    changeCharacterIndex(value)
  }

  const selectCharacterRow = (
    value: number,
    modifiers: CharacterRowSelectionModifiers,
  ) => {
    setSelectedCharacterIndices((current) =>
      updateCharacterRowSelection(current, value, modifiers),
    )
    changeCharacterIndex(value)
  }

  const changeCharacterColour = (value: number) => {
    if (synchronized) {
      tools.setCharacterColour(value)
    } else {
      setLocalCharacterColour(value)
    }
  }

  const changeMulticolour = (nextMulticolour: boolean) => {
    if (synchronized) {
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

  const replaceCharacterBitmap = (label: string, rows: readonly number[]) => {
    session.execute(`${label} character ${characterIndex}`, {
      type: 'character/replace-bitmap',
      characterIndex,
      rows,
    })
  }

  const applyCharacterOperation = (operation: CharacterBitmapOperation) => {
    const labels: Readonly<Record<CharacterBitmapOperation, string>> = {
      clear: 'Clear',
      invert: 'Invert',
      'flip-horizontal': 'Flip horizontally',
      'flip-vertical': 'Flip vertically',
      'rotate-clockwise': 'Rotate clockwise',
      'rotate-counterclockwise': 'Rotate counterclockwise',
      'shift-up': 'Shift up',
      'shift-down': 'Shift down',
      'shift-left': 'Shift left',
      'shift-right': 'Shift right',
    }
    replaceCharacterBitmap(
      labels[operation],
      transformCharacterBitmap(characterRows, operation, mode),
    )
  }

  return (
    <section className="workspace-panel character-panel" data-panel-instance={instanceId}>
      <div className="character-editor-workbench">
        <div className="character-editor-tools">
          <div className="character-command-row">
            {canSyncToScreen ? (
              <label className="checkbox-control">
                <input
                  type="checkbox"
                  checked={syncToScreen}
                  onChange={(event) => changeSync(event.currentTarget.checked)}
                />
                <span>Sync to screen</span>
              </label>
            ) : null}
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
                    selectOnlyCharacter(value)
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
            <PixelSourcePicker
              mode={mode}
              selected={pixelSource}
              characterColour={characterColour}
              onChange={setPixelSource}
              onCharacterColourChange={changeCharacterColour}
            />
          </div>
          {characterColour === project.registers.background && (
            <p className="colour-collision-warning" role="status">
              CHAR and BG are the same colour, so the character shapes are hidden.
            </p>
          )}
        </div>
        <CharacterPixelGrid
          characterIndex={characterIndex}
          mode={mode}
          source={pixelSource}
          characterColour={characterColour}
          pixelSize={28}
          showGrid={showCharacterGrid}
        />
        <CharacterOperationsPanel
          canPaste={characterClipboard?.length === project.target.characterHeight}
          canRotate={project.target.characterHeight === 8}
          showGrid={showCharacterGrid}
          onCopy={() => setCharacterClipboard([...characterRows])}
          onPaste={() => {
            if (characterClipboard !== undefined) {
              replaceCharacterBitmap('Paste into', characterClipboard)
            }
          }}
          onRevert={() => replaceCharacterBitmap(
            'Revert',
            originalCharacterRows(characterIndex, project.target.characterHeight),
          )}
          onOperation={applyCharacterOperation}
          onShowGridChange={setShowCharacterGrid}
        />
      </div>

      <div className="character-set-browser">
        <div className="character-set-tabs" role="tablist" aria-label="Character set view">
          <strong>Character set</strong>
          <button
            type="button"
            id={`${characterSetTabsId}-grid-tab`}
            role="tab"
            aria-selected={characterSetView === 'grid'}
            aria-controls={`${characterSetTabsId}-grid-panel`}
            onClick={() => setCharacterSetView('grid')}
          >
            Grid
          </button>
          <button
            type="button"
            id={`${characterSetTabsId}-list-tab`}
            role="tab"
            aria-selected={characterSetView === 'list'}
            aria-controls={`${characterSetTabsId}-list-panel`}
            onClick={() => setCharacterSetView('list')}
          >
            List
          </button>
        </div>
        {characterSetView === 'grid' ? (
          <div
            id={`${characterSetTabsId}-grid-panel`}
            role="tabpanel"
            aria-labelledby={`${characterSetTabsId}-grid-tab`}
          >
            <CharacterPalette
              mode={mode}
              characterColour={characterColour}
              selectedIndex={characterIndex}
              onSelect={selectOnlyCharacter}
            />
          </div>
        ) : (
          <div
            id={`${characterSetTabsId}-list-panel`}
            role="tabpanel"
            aria-labelledby={`${characterSetTabsId}-list-tab`}
          >
            <CharacterList
              mode={mode}
              characterColour={characterColour}
              focusedIndex={characterIndex}
              selectedIndices={selectedCharacterIndices}
              onSelect={selectCharacterRow}
            />
          </div>
        )}
      </div>

      <p className="panel-hint">
        {canSyncToScreen
          ? 'With sync enabled, the focused anchor cell in the Screen document selects the character, CHAR colour, and mode here. Disable sync to inspect another character independently. '
          : 'This additional Character editor keeps an independent character, CHAR colour, and mode. '}
        The character-set browser remains available for single- and multi-cell
        selections. Bitmap bytes remain shared.
      </p>
    </section>
  )
}
