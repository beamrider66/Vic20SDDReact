import { useEffect, useId, useMemo, useRef, useState } from 'react'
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
  CharacterRowsOperationsMenu,
  copyCharacterRows,
  createPasteCharacterRowsCommands,
  createSimpleCharacterRowsCommands,
  createSwapCharacterPairCommands,
  createSwapMulticolourRowsCommands,
  originalCharacterRows,
  PixelSourcePicker,
  summarizeScreenSelectionPreviewModes,
  updateCharacterRowSelection,
  type CharacterPreviewMode,
  type CharacterRowSelectionModifiers,
  type CharacterRowsClipboardEntry,
  type CharacterRowsMenuAction,
} from '../character'

export function CharacterPanel({
  instanceId,
  canSyncToScreen,
}: {
  readonly instanceId: string
  readonly canSyncToScreen: boolean
}) {
  const session = useProjectSession()
  const { documentEpoch, project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const tools = useEditorTools()
  const [syncToScreen, setSyncToScreen] = useState(canSyncToScreen)
  const [localCharacterIndex, setLocalCharacterIndex] = useState(tools.characterIndex)
  const [localMulticolour, setLocalMulticolour] = useState(tools.multicolour)
  const [pixelSource, setPixelSource] =
    useState<PixelColourSource>('character')
  const [characterSetView, setCharacterSetView] = useState<'grid' | 'list'>('grid')
  const [characterClipboard, setCharacterClipboard] = useState<readonly number[]>()
  const [showCharacterGrid, setShowCharacterGrid] = useState(true)
  const [selectedCharacterIndices, setSelectedCharacterIndices] =
    useState<ReadonlySet<number>>(() => new Set([tools.characterIndex]))
  const [characterPreviewModes, setCharacterPreviewModes] =
    useState<ReadonlyMap<number, CharacterPreviewMode>>(() => new Map())
  const [characterRowsClipboard, setCharacterRowsClipboard] =
    useState<readonly CharacterRowsClipboardEntry[]>([])
  const [rowsOperationsMenu, setRowsOperationsMenu] = useState<{
    readonly ownerDocument: Document
    readonly x: number
    readonly y: number
  }>()
  const characterSetTabsId = useId()
  const synchronized = canSyncToScreen && syncToScreen
  const characterIndex = synchronized
    ? tools.characterIndex
    : localCharacterIndex
  const syncedCharacterColour = synchronized && tools.screenCellFocused
    ? tools.characterColour
    : undefined
  const multicolour = synchronized ? tools.multicolour : localMulticolour
  const mode = multicolour ? 'multicolour' : 'hires'
  const characterRows = project.characters[characterIndex]?.rows ?? []
  const previousCharacterIndexRef = useRef(characterIndex)
  const handledScreenSelectionRevealRef = useRef(0)
  const multicolourPreviewIndices = useMemo(
    () => new Set(
      [...characterPreviewModes]
        .filter(([, previewMode]) => previewMode === 'multicolour')
        .map(([previewCharacterIndex]) => previewCharacterIndex),
    ),
    [characterPreviewModes],
  )

  useEffect(() => {
    if (previousCharacterIndexRef.current === characterIndex) {
      return
    }
    previousCharacterIndexRef.current = characterIndex
    setSelectedCharacterIndices((current) =>
      current.has(characterIndex) ? current : new Set([characterIndex]),
    )
  }, [characterIndex])

  useEffect(() => {
    setLocalCharacterIndex(0)
    setLocalMulticolour(false)
    setPixelSource('character')
    setSelectedCharacterIndices(new Set([0]))
    setCharacterPreviewModes(new Map())
    setCharacterClipboard(undefined)
    setCharacterRowsClipboard([])
    setRowsOperationsMenu(undefined)
    handledScreenSelectionRevealRef.current = 0
  }, [documentEpoch])

  const changeCharacterIndex = (value: number) => {
    if (synchronized) {
      tools.setScreenCellFocused(false)
      tools.setCharacterIndex(value)
    } else {
      setLocalCharacterIndex(value)
    }
  }

  const showScreenSelection = (
    switchToList: boolean,
    cells = tools.screenSelectionCells,
  ) => {
    const first = cells[0]?.characterIndex
    if (first === undefined) {
      return
    }
    if (switchToList) {
      setCharacterSetView('list')
    }
    setSelectedCharacterIndices(
      new Set(cells.map((cell) => cell.characterIndex)),
    )
    setCharacterPreviewModes(
      summarizeScreenSelectionPreviewModes(cells),
    )
    changeCharacterIndex(first)
  }

  useEffect(() => {
    const request = tools.screenSelectionReveal
    if (
      !canSyncToScreen ||
      request === undefined ||
      handledScreenSelectionRevealRef.current === request.requestId
    ) {
      return
    }
    handledScreenSelectionRevealRef.current = request.requestId
    showScreenSelection(true, request.cells)
  }, [
    canSyncToScreen,
    tools.screenSelectionReveal?.requestId,
  ])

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
      setLocalMulticolour(tools.multicolour)
    } else {
      tools.setScreenCellFocused(tools.screenSelectionCells.length > 0)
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

  const executeRowsCommands = (
    label: string,
    commands: ReturnType<typeof createSimpleCharacterRowsCommands>,
  ) => {
    if (commands.length === 0) {
      return
    }
    session.execute(label, { type: 'project/batch', commands })
  }

  const handleRowsMenuAction = (action: CharacterRowsMenuAction) => {
    const selectedCount = selectedCharacterIndices.size
    switch (action) {
      case 'revert':
      case 'invert':
      case 'clear':
        executeRowsCommands(
          `${action === 'revert' ? 'Revert' : action === 'invert' ? 'Invert' : 'Clear'} ${selectedCount} character rows`,
          createSimpleCharacterRowsCommands(
            project,
            selectedCharacterIndices,
            action,
          ),
        )
        return
      case 'copy':
        setCharacterRowsClipboard(
          copyCharacterRows(project, selectedCharacterIndices),
        )
        return
      case 'paste':
      case 'smart-paste': {
        const commands = createPasteCharacterRowsCommands(
          project,
          characterRowsClipboard,
          characterIndex,
          action === 'smart-paste',
        )
        const pastedCount = Math.min(
          characterRowsClipboard.length,
          project.characters.length - characterIndex,
        )
        executeRowsCommands(
          `${action === 'smart-paste' ? 'Smart paste' : 'Paste'} ${pastedCount} character rows`,
          commands,
        )
        return
      }
      case 'swap-pair':
      case 'smart-pair-swap':
        executeRowsCommands(
          `${action === 'smart-pair-swap' ? 'Smart swap' : 'Swap'} character pair`,
          createSwapCharacterPairCommands(
            project,
            selectedCharacterIndices,
            action === 'smart-pair-swap',
          ),
        )
        return
      case 'select-all':
        setSelectedCharacterIndices(
          new Set(project.characters.map((_, index) => index)),
        )
        return
      case 'select-screen-selection': {
        showScreenSelection(false)
        return
      }
      default: {
        const selectors: Readonly<Record<
          Exclude<
            CharacterRowsMenuAction,
            | 'revert'
            | 'invert'
            | 'clear'
            | 'copy'
            | 'paste'
            | 'swap-pair'
            | 'select-all'
            | 'select-screen-selection'
            | 'smart-paste'
            | 'smart-pair-swap'
          >,
          readonly [number, number]
        >> = {
          'swap-bg-border': [0, 1],
          'swap-bg-character': [0, 2],
          'swap-bg-auxiliary': [0, 3],
          'swap-border-character': [1, 2],
          'swap-border-auxiliary': [1, 3],
          'swap-character-auxiliary': [2, 3],
        }
        const [firstSelector, secondSelector] = selectors[action]
        executeRowsCommands(
          `Swap MC selectors on ${selectedCount} character rows`,
          createSwapMulticolourRowsCommands(
            project,
            selectedCharacterIndices,
            firstSelector,
            secondSelector,
          ),
        )
      }
    }
  }

  return (
    <section className="workspace-panel character-panel" data-panel-instance={instanceId}>
      <div className="character-editor-workbench">
        <div className="character-editor-tools">
          <div className="character-command-row">
            {canSyncToScreen ? (
              <label
                className="checkbox-control"
                title="Follow the focus cell selected in the Screen editor"
              >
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
                title="Character slot being edited"
                value={characterIndex}
                onChange={(event) => {
                  const value = Number(event.currentTarget.value)
                  if (Number.isInteger(value) && value >= 0 && value < hardware.character.count) {
                    selectOnlyCharacter(value)
                  }
                }}
              />
            </label>
            <label
              className="checkbox-control character-mc-control"
              title="Preview and edit this character using VIC multicolour pixels"
            >
              <input
                className="character-mc-input"
                type="checkbox"
                checked={multicolour}
                onChange={(event) =>
                  changeMulticolour(event.currentTarget.checked)
                }
              />
              <span
                className={`character-mc-swatch${multicolour ? ' checked' : ''}`}
                aria-hidden="true"
              />
              <span className="character-mc-label">
                <span className="character-mc-label-primary">MC</span>
                <span className="character-mc-label-detail">(Multicolor)</span>
              </span>
            </label>
            <PixelSourcePicker
              mode={mode}
              selected={pixelSource}
              characterColour={syncedCharacterColour}
              onChange={setPixelSource}
            />
          </div>
          {syncedCharacterColour === project.registers.background && (
            <p className="colour-collision-warning" role="status">
              CHAR and BG are the same colour in the synced screen cell, so its
              character shape is hidden on screen.
            </p>
          )}
        </div>
        <CharacterPixelGrid
          characterIndex={characterIndex}
          mode={mode}
          source={pixelSource}
          characterColour={syncedCharacterColour}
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
        <div className="character-set-tabs">
          <strong>Character set</strong>
          <div className="character-view-tabs" role="tablist" aria-label="Character set view">
            <button
              type="button"
              id={`${characterSetTabsId}-grid-tab`}
              role="tab"
              aria-selected={characterSetView === 'grid'}
              aria-controls={`${characterSetTabsId}-grid-panel`}
              title="Browse the complete character set as thumbnails"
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
              title="Browse character slots with ROM, modified, usage, Hires, and MC previews"
              onClick={() => setCharacterSetView('list')}
            >
              List
            </button>
          </div>
          <button
            className="character-operations-trigger"
            type="button"
            aria-haspopup="menu"
            aria-expanded={rowsOperationsMenu !== undefined}
            title="Operations for the selected character rows"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              if (rowsOperationsMenu !== undefined) {
                setRowsOperationsMenu(undefined)
                return
              }
              const button = event.currentTarget
              const bounds = button.getBoundingClientRect()
              const ownerDocument = button.ownerDocument
              const menuWidth = 320
              setRowsOperationsMenu({
                ownerDocument,
                x: bounds.right - menuWidth,
                y: bounds.bottom + 4,
              })
            }}
          >
            Operations <span aria-hidden="true">▾</span>
          </button>
        </div>
        {characterSetView === 'grid' ? (
          <div
            id={`${characterSetTabsId}-grid-panel`}
            role="tabpanel"
            aria-labelledby={`${characterSetTabsId}-grid-tab`}
          >
            <CharacterPalette
              multicolourIndices={multicolourPreviewIndices}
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
              focusedIndex={characterIndex}
              selectedIndices={selectedCharacterIndices}
              onSelect={selectCharacterRow}
            />
          </div>
        )}
      </div>

      <p className="panel-hint">
        {canSyncToScreen
          ? 'With sync enabled, the focused anchor cell in the Screen document selects the character and mode here, and its CHAR swatch shows the cell colour. Without a synced cell the swatch is grey. Disable sync to inspect another character independently. '
          : 'This additional Character editor keeps an independent character and mode; its CHAR swatch is grey because character colour belongs to screen cells. '}
        The character-set browser remains available for single- and multi-cell
        selections. Its global-register colours, neutral CHAR colour, and
        side-by-side Hires/MC interpretations are previews; bitmap bytes and
        operations remain shared project data. Right-drag the bitmap to paint
        BG pixels.
      </p>
      {rowsOperationsMenu === undefined ? null : (
        <CharacterRowsOperationsMenu
          ownerDocument={rowsOperationsMenu.ownerDocument}
          x={rowsOperationsMenu.x}
          y={rowsOperationsMenu.y}
          selectedCount={selectedCharacterIndices.size}
          canPaste={
            characterRowsClipboard.length > 0 &&
            characterRowsClipboard.every(
              (entry) => entry.rows.length === project.target.characterHeight,
            )
          }
          canSelectScreenSelection={
            tools.screenSelectionCells.length > 0
          }
          onAction={handleRowsMenuAction}
          onClose={() => setRowsOperationsMenu(undefined)}
        />
      )}
    </section>
  )
}
