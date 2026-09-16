import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { decodeColourCell } from '../../domain/colour'
import type { SetScreenCellCommand } from '../../domain/commands'
import { getHardwarePalette, getHardwareProfile } from '../../hardware'
import {
  clampScreenViewport,
  drawScreenViewport,
  fitScreenViewportToLogicalScreen,
  MAX_SCREEN_VIEWPORT_COLUMNS,
  MAX_SCREEN_VIEWPORT_ROWS,
  screenCellAtCanvasPoint,
  type ScreenCellOverride,
  type ScreenViewMode,
} from '../../rendering'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { useEditorTools } from '../../state/EditorToolsContext'
import { paletteColourStyle } from '../colourStyles'
import {
  copyScreenSelection,
  createCutSelectionCommands,
  createDropSelectionCommands,
  createPasteSelectionCommands,
  type ScreenClipboard,
  type ScreenClipboardSource,
} from '../screen/clipboard'
import {
  ALL_SCREEN_AFFECTS,
  describeScreenAffects,
  screenAttributesForAffects,
  toggleScreenAffect,
  type ScreenAffects,
} from '../screen/affects'
import { ScreenAffectsMenu } from '../screen/ScreenAffectsMenu'
import { ScreenSpritesMenu } from '../screen/ScreenSpritesMenu'
import {
  createSpriteLayoutCommands,
  type SpriteLayoutDirection,
} from '../screen/sprites'
import {
  createBitmapEditorConfig,
  type BitmapEditorConfig,
} from '../bitmap/bitmapSelection'
import {
  describeScreenSelection,
  dragScreenSelectionToPointer,
  MIXED_SELECTION_VALUE,
  normalizeScreenSelection,
  screenSelectionCellIndices,
  screenSelectionContainsCell,
  summarizeScreenSelectionColours,
  type ScreenSelection,
} from '../screen/selection'
import {
  constrainScreenStrokeTarget,
  screenStrokeCharacterForButton,
  screenStrokeCellsBetween,
  type ScreenStrokeAxis,
  type ScreenStrokePoint,
} from '../screen/stroke'
import { createScreenDrawCursor } from '../screen/cursor'
import {
  sameScreenCellFocus,
  type ScreenCellFocusIdentity,
} from '../screen/focus'
import {
  createClearSelectionCommands,
  createFillSelectionCommands,
} from '../screen/fill'
import {
  SCREEN_ZOOM_STEPS,
  stepScreenZoom,
  type ScreenZoom,
} from '../screen/zoom'
import {
  moveScreenSelectionByKey,
  nextScreenTypingCursor,
  nextScreenTypingLine,
  previousScreenTypingCursor,
  screenSelectionAtCursor,
  screenTypingCursorForCharacter,
  singleCellTypingCursor,
  vic20ScreenCodeForKeyboardKey,
  type ScreenTypingCursor,
} from '../screen/typing'
import { createScreenTextPaste } from '../screen/textPaste'
import {
  copyScreenCellsThroughBrowser,
  readSystemScreenClipboard,
  writeSystemScreenClipboard,
} from '../screen/systemClipboard'

interface ScreenSelectionDrag {
  readonly pointerId: number
  readonly source: ScreenSelection
  readonly grabbedRow: number
  readonly grabbedColumn: number
  destination: ScreenSelection
  copy: boolean
  moved: boolean
}

interface ScreenPaintStroke {
  readonly pointerId: number
  readonly screenId: string
  readonly screenName: string
  readonly screenColumns: number
  readonly character: number
  readonly characterColour: number
  readonly multicolour: boolean
  readonly erase: boolean
  readonly affects: ScreenAffects
  readonly origin: ScreenStrokePoint
  readonly cells: Map<number, SetScreenCellCommand>
  lastCell?: ScreenStrokePoint
  axis: ScreenStrokeAxis | undefined
  constrained: boolean
}

function isCopyDragModifier(event: {
  readonly altKey: boolean
  readonly ctrlKey: boolean
  readonly metaKey: boolean
}): boolean {
  return event.altKey || event.ctrlKey || event.metaKey
}

export function ScreenPanel({
  instanceId,
  onEditSelectionAsBitmap,
}: {
  readonly instanceId: string
  readonly onEditSelectionAsBitmap?: (config: BitmapEditorConfig) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const multicolourCheckboxRef = useRef<HTMLInputElement>(null)
  const selectionPointerRef = useRef<number | undefined>(undefined)
  const selectionDragRef = useRef<ScreenSelectionDrag | undefined>(undefined)
  const paintStrokeRef = useRef<ScreenPaintStroke | undefined>(undefined)
  const typingColourRef = useRef<number | undefined>(undefined)
  const syncedScreenCellRef = useRef<ScreenCellFocusIdentity | undefined>(
    undefined,
  )
  const session = useProjectSession()
  const { documentEpoch, project } = useProjectSessionSnapshot()
  const tools = useEditorTools()
  const hardware = getHardwareProfile(project.target.hardware)
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours
  const initialViewport = fitScreenViewportToLogicalScreen(
    project.target.columns,
    project.target.rows,
  )
  const [screenIndex, setScreenIndex] = useState(0)
  const [viewportColumn, setViewportColumn] = useState(0)
  const [viewportRow, setViewportRow] = useState(0)
  const [viewportColumns, setViewportColumns] = useState(initialViewport.columns)
  const [viewportRows, setViewportRows] = useState(initialViewport.rows)
  const [zoom, setZoom] = useState<ScreenZoom>(1)
  const [viewMode, setViewMode] = useState<ScreenViewMode>('normal')
  const [showGrid, setShowGrid] = useState(true)
  const [interactionMode, setInteractionMode] = useState<'select' | 'draw'>('select')
  const [selection, setSelection] = useState<ScreenSelection | undefined>(undefined)
  const [selectionDragPreview, setSelectionDragPreview] = useState<{
    readonly selection: ScreenSelection
    readonly copy: boolean
  }>()
  const [paintPreview, setPaintPreview] = useState<
    ReadonlyMap<number, ScreenCellOverride>
  >(() => new Map())
  const [clipboard, setClipboard] = useState<ScreenClipboard | undefined>(undefined)
  const [affects, setAffects] = useState<ScreenAffects>(ALL_SCREEN_AFFECTS)
  const [affectsMenu, setAffectsMenu] = useState<{
    readonly ownerDocument: Document
    readonly x: number
    readonly y: number
  }>()
  const [spritesMenu, setSpritesMenu] = useState<{
    readonly ownerDocument: Document
    readonly x: number
    readonly y: number
  }>()
  const closeAffectsMenu = useCallback(() => setAffectsMenu(undefined), [])
  const closeSpritesMenu = useCallback(() => setSpritesMenu(undefined), [])
  const activeScreenIndex = Math.min(screenIndex, project.screens.length - 1)
  const activeScreen = project.screens[activeScreenIndex]
  const focusedScreenCharacter = selection === undefined || activeScreen === undefined
    ? undefined
    : activeScreen.characterRam[
        selection.anchorRow * project.target.columns + selection.anchorColumn
      ]
  const viewport = clampScreenViewport(
    {
      column: viewportColumn,
      row: viewportRow,
      columns: viewportColumns,
      rows: viewportRows,
    },
    project.target.columns,
    project.target.rows,
  )
  const nativeWidth = viewport.columns * hardware.character.width
  const nativeHeight = viewport.rows * project.target.characterHeight
  const overlayStyle = (candidate: ScreenSelection | undefined) => {
    if (candidate === undefined) {
      return undefined
    }
    const bounds = normalizeScreenSelection(candidate)
    const visible = {
      firstRow: Math.max(bounds.firstRow, viewport.row),
      lastRow: Math.min(bounds.lastRow, viewport.row + viewport.rows - 1),
      firstColumn: Math.max(bounds.firstColumn, viewport.column),
      lastColumn: Math.min(
        bounds.lastColumn,
        viewport.column + viewport.columns - 1,
      ),
    }
    if (
      visible.firstRow > visible.lastRow ||
      visible.firstColumn > visible.lastColumn
    ) {
      return undefined
    }
    return {
      left: `${((visible.firstColumn - viewport.column) / viewport.columns) * 100}%`,
      top: `${((visible.firstRow - viewport.row) / viewport.rows) * 100}%`,
      width: `${
        ((visible.lastColumn - visible.firstColumn + 1) / viewport.columns) * 100
      }%`,
      height: `${
        ((visible.lastRow - visible.firstRow + 1) / viewport.rows) * 100
      }%`,
    }
  }
  const selectionStyle = overlayStyle(selection)
  const selectionDragStyle = overlayStyle(selectionDragPreview?.selection)
  const focusCellStyle = selection === undefined ||
    selection.anchorRow < viewport.row ||
    selection.anchorRow >= viewport.row + viewport.rows ||
    selection.anchorColumn < viewport.column ||
    selection.anchorColumn >= viewport.column + viewport.columns
    ? undefined
    : {
        left: `${
          ((selection.anchorColumn - viewport.column) / viewport.columns) * 100
        }%`,
        top: `${
          ((selection.anchorRow - viewport.row) / viewport.rows) * 100
        }%`,
        width: `${100 / viewport.columns}%`,
        height: `${100 / viewport.rows}%`,
      }
  const selectedCellIndices = useMemo(
    () => selection === undefined
      ? []
      : screenSelectionCellIndices(selection, project.target.columns),
    [project.target.columns, selection],
  )
  const selectedColours = useMemo(
    () => activeScreen === undefined || selectedCellIndices.length === 0
      ? undefined
      : summarizeScreenSelectionColours(
          hardware,
          activeScreen.colourRam,
          selectedCellIndices,
        ),
    [activeScreen, hardware, selectedCellIndices],
  )
  const displayedCharacterColour = selectedColours?.characterColour ??
    tools.characterColour
  const displayedMulticolour = selectedColours?.multicolour ?? tools.multicolour
  const mixedCharacterColour =
    displayedCharacterColour === MIXED_SELECTION_VALUE
  const mixedMulticolour = displayedMulticolour === MIXED_SELECTION_VALUE
  const drawCursor = useMemo(
    () => createScreenDrawCursor(
      project,
      tools.characterIndex,
      tools.characterColour,
      tools.multicolour,
    ),
    [
      project,
      tools.characterColour,
      tools.characterIndex,
      tools.multicolour,
    ],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null || activeScreen === undefined) {
      return
    }
    const context = canvas.getContext('2d', { alpha: false })
    if (context === null) {
      return
    }
    const draw = () => {
      drawScreenViewport(
        context,
        project,
        activeScreenIndex,
        viewport,
        viewMode,
        paintPreview,
      )
    }
    const ownerWindow = canvas.ownerDocument.defaultView
    if (ownerWindow === null) {
      draw()
      return
    }
    const frame = ownerWindow.requestAnimationFrame(draw)
    return () => ownerWindow.cancelAnimationFrame(frame)
  }, [
    activeScreen,
    activeScreenIndex,
    project,
    paintPreview,
    viewMode,
    viewport.column,
    viewport.columns,
    viewport.row,
    viewport.rows,
  ])

  useEffect(() => {
    const initialCursor = activeScreen === undefined
      ? undefined
      : screenTypingCursorForCharacter(
          activeScreen.characterRam,
          project.target.columns,
          160,
        )
    setSelection(
      initialCursor === undefined
        ? undefined
        : screenSelectionAtCursor(initialCursor),
    )
    if (initialCursor !== undefined) {
      canvasRef.current?.focus({ preventScroll: true })
    }
    selectionPointerRef.current = undefined
    selectionDragRef.current = undefined
    setSelectionDragPreview(undefined)
    paintStrokeRef.current = undefined
    setPaintPreview(new Map())
    setClipboard(undefined)
    setAffectsMenu(undefined)
    setSpritesMenu(undefined)
    typingColourRef.current = undefined
  }, [
    activeScreenIndex,
    documentEpoch,
    project.target.columns,
    project.target.rows,
  ])

  useEffect(() => {
    const nextViewport = fitScreenViewportToLogicalScreen(
      project.target.columns,
      project.target.rows,
    )
    setScreenIndex(0)
    setViewportColumn(0)
    setViewportRow(0)
    setViewportColumns(nextViewport.columns)
    setViewportRows(nextViewport.rows)
    setAffects(ALL_SCREEN_AFFECTS)
  }, [documentEpoch])

  useEffect(() => {
    if (multicolourCheckboxRef.current !== null) {
      multicolourCheckboxRef.current.indeterminate = mixedMulticolour
    }
  }, [mixedMulticolour])

  useEffect(() => {
    tools.setScreenSelectionCells(
      activeScreen === undefined
        ? []
        : selectedCellIndices.map((cellIndex) => ({
            characterIndex: activeScreen.characterRam[cellIndex] ?? 0,
            multicolour: decodeColourCell(
              hardware,
              activeScreen.colourRam[cellIndex] ?? 0,
            ).multicolour,
          })),
    )
  }, [activeScreen, hardware, selectedCellIndices, tools.setScreenSelectionCells])

  const cellAtPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const bounds = canvas.getBoundingClientRect()
    const x = (event.clientX - bounds.left) * (canvas.width / bounds.width)
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height)
    return screenCellAtCanvasPoint(
      x,
      y,
      viewport,
      hardware.character.width,
      project.target.characterHeight,
      project.target.columns,
    )
  }

  const syncToolsToCell = (
    cellIndex: number,
    screen: ScreenClipboardSource | undefined = activeScreen,
  ) => {
    if (screen === undefined) {
      return
    }
    const colourCell = decodeColourCell(
      hardware,
      screen.colourRam[cellIndex] ?? 0,
    )
    tools.setCharacterIndex(screen.characterRam[cellIndex] ?? 0)
    tools.setCharacterColour(colourCell.characterColour)
    tools.setMulticolour(colourCell.multicolour)
    tools.setScreenCellFocused(true)
  }

  useEffect(() => {
    if (selection === undefined || activeScreen === undefined) {
      syncedScreenCellRef.current = undefined
      tools.setScreenCellFocused(false)
      return
    }
    const cellIndex =
      selection.anchorRow * project.target.columns + selection.anchorColumn
    const nextFocus: ScreenCellFocusIdentity = {
      documentEpoch,
      screenId: activeScreen.id,
      cellIndex,
      character: activeScreen.characterRam[cellIndex] ?? 0,
      colourCell: activeScreen.colourRam[cellIndex] ?? 0,
    }
    if (sameScreenCellFocus(syncedScreenCellRef.current, nextFocus)) {
      return
    }
    syncedScreenCellRef.current = nextFocus
    syncToolsToCell(cellIndex, activeScreen)
  }, [activeScreen, documentEpoch, project.target.columns, selection])

  const applyColourToSelection = (characterColour: number) => {
    tools.setCharacterColour(characterColour)
    typingColourRef.current = characterColour
    if (selectedCellIndices.length === 0 || activeScreen === undefined) {
      return
    }
    session.execute(`Set CHAR colour on ${selectedCellIndices.length} cells`, {
      type: 'project/batch',
      commands: selectedCellIndices.map((cellIndex) => ({
        type: 'screen/set-cell' as const,
        screenId: activeScreen.id,
        cellIndex,
        characterColour,
      })),
    })
  }

  const applyMulticolourToSelection = (multicolour: boolean) => {
    tools.setMulticolour(multicolour)
    if (selectedCellIndices.length === 0 || activeScreen === undefined) {
      return
    }
    session.execute(`Set MC on ${selectedCellIndices.length} cells`, {
      type: 'project/batch',
      commands: selectedCellIndices.map((cellIndex) => ({
        type: 'screen/set-cell' as const,
        screenId: activeScreen.id,
        cellIndex,
        multicolour,
      })),
    })
  }

  const fillSelection = () => {
    if (selectedCellIndices.length === 0 || activeScreen === undefined) {
      return
    }
    const commands = createFillSelectionCommands(
      activeScreen.id,
      selectedCellIndices,
      tools.characterIndex,
      tools.characterColour,
      tools.multicolour,
      affects,
    )
    session.execute(
      `Fill ${describeScreenAffects(affects)} on ${selectedCellIndices.length} screen cells`,
      {
        type: 'project/batch',
        commands,
      },
    )
  }

  const clearSelection = () => {
    if (selectedCellIndices.length === 0 || activeScreen === undefined) {
      return
    }
    const commands = createClearSelectionCommands(
      activeScreen.id,
      selectedCellIndices,
      project.backgroundCharacter,
    )
    session.execute(
      `Clear ${selectedCellIndices.length} screen cells with character ${project.backgroundCharacter}`,
      { type: 'project/batch', commands },
    )
  }

  const revealTypingCursor = (cursor: ScreenTypingCursor) => {
    if (cursor.column < viewport.column) {
      setViewportColumn(cursor.column)
    } else if (cursor.column >= viewport.column + viewport.columns) {
      setViewportColumn(cursor.column - viewport.columns + 1)
    }
    if (cursor.row < viewport.row) {
      setViewportRow(cursor.row)
    } else if (cursor.row >= viewport.row + viewport.rows) {
      setViewportRow(cursor.row - viewport.rows + 1)
    }
  }

  const moveTypingCursor = (cursor: ScreenTypingCursor) => {
    setSelection(screenSelectionAtCursor(cursor))
    revealTypingCursor(cursor)
  }

  const typeCharacterAtCursor = (
    cursor: ScreenTypingCursor,
    character: number,
    key: string,
  ) => {
    if (activeScreen === undefined) {
      return
    }
    const characterColour =
      typingColourRef.current ?? tools.characterColour
    typingColourRef.current = characterColour
    const cellIndex = cursor.row * project.target.columns + cursor.column
    session.execute(`Type ${JSON.stringify(key)} on ${activeScreen.name}`, {
      type: 'screen/set-cell',
      screenId: activeScreen.id,
      cellIndex,
      character,
      characterColour,
      multicolour: false,
    })
    moveTypingCursor(nextScreenTypingCursor(
      cursor,
      project.target.columns,
      project.target.rows,
    ))
  }

  const backspaceAtCursor = (cursor: ScreenTypingCursor) => {
    if (activeScreen === undefined) {
      return
    }
    const previous = previousScreenTypingCursor(
      cursor,
      project.target.columns,
    )
    session.execute(`Backspace on ${activeScreen.name}`, {
      type: 'screen/set-cell',
      screenId: activeScreen.id,
      cellIndex: previous.row * project.target.columns + previous.column,
      character: project.backgroundCharacter,
    })
    moveTypingCursor(previous)
  }

  const layoutSpriteSelection = (direction: SpriteLayoutDirection) => {
    if (selection === undefined || activeScreen === undefined) {
      return
    }
    const startCharacter = tools.characterIndex
    const commands = createSpriteLayoutCommands(
      activeScreen.id,
      project.target.columns,
      selection,
      startCharacter,
      hardware.character.count,
      tools.characterColour,
      tools.multicolour,
      affects,
      direction,
    )
    session.execute(
      `Layout ${commands.length} graphics cells by ${direction}`,
      { type: 'project/batch', commands },
    )
    const commandsByCell = new Map(
      commands.map((command) => [command.cellIndex, command]),
    )
    tools.revealScreenSelectionInCharacterEditor(
      selectedCellIndices.map((cellIndex) => {
        const command = commandsByCell.get(cellIndex)
        return {
          characterIndex: command?.character ??
            activeScreen.characterRam[cellIndex] ?? 0,
          multicolour: command?.multicolour ?? decodeColourCell(
            hardware,
            activeScreen.colourRam[cellIndex] ?? 0,
          ).multicolour,
        }
      }),
    )
  }

  const editSelectionAsBitmap = () => {
    if (
      selection === undefined ||
      activeScreen === undefined ||
      onEditSelectionAsBitmap === undefined
    ) {
      return
    }
    onEditSelectionAsBitmap(
      createBitmapEditorConfig(activeScreen.id, normalizeScreenSelection(selection)),
    )
  }

  const copySelectionToClipboard = (): ScreenClipboard | undefined => {
    if (selection === undefined || activeScreen === undefined) {
      return undefined
    }
    const nextClipboard = copyScreenSelection(
      hardware,
      activeScreen,
      project.target.columns,
      selection,
    )
    setClipboard(nextClipboard)
    return nextClipboard
  }

  const cutSelectionToClipboard = () => {
    if (selection === undefined || activeScreen === undefined) {
      return
    }
    copySelectionToClipboard()
    const commands = createCutSelectionCommands(
      activeScreen.id,
      project.target.columns,
      selection,
      project.backgroundCharacter,
    )
    session.execute(`Cut ${commands.length} screen cells`, {
      type: 'project/batch',
      commands,
    })
    tools.setCharacterIndex(project.backgroundCharacter)
    tools.setCharacterColour(0)
    tools.setMulticolour(false)
    typingColourRef.current = 0
  }

  const pasteClipboard = (source = clipboard) => {
    if (
      source === undefined ||
      selection === undefined ||
      activeScreen === undefined
    ) {
      return
    }
    const commands = createPasteSelectionCommands(
      source,
      affects,
      activeScreen.id,
      project.target.columns,
      project.target.rows,
      selection,
    )
    if (commands.length === 0) {
      return
    }
    session.execute(
      `Paste ${describeScreenAffects(affects)} to ${commands.length} screen cells`,
      {
        type: 'project/batch',
        commands,
      },
    )
    const destination = normalizeScreenSelection(selection)
    setSelection({
      anchorRow: destination.firstRow,
      anchorColumn: destination.firstColumn,
      focusRow: destination.lastRow,
      focusColumn: destination.lastColumn,
    })
  }

  const handleScreenCopy = (
    event: ReactClipboardEvent<HTMLCanvasElement>,
    cut = false,
  ) => {
    const copied = copySelectionToClipboard()
    if (copied === undefined) return
    event.preventDefault()
    writeSystemScreenClipboard(
      event.clipboardData,
      copied,
      project.keyboardCharacterBase,
    )
    if (cut) cutSelectionToClipboard()
  }

  const copyThroughBrowser = (cut: boolean) => {
    const canvas = canvasRef.current
    const copied = copySelectionToClipboard()
    if (canvas !== null && copied !== undefined) {
      copyScreenCellsThroughBrowser(
        canvas.ownerDocument,
        copied,
        project.keyboardCharacterBase,
      )
    }
    if (cut) cutSelectionToClipboard()
    canvas?.focus({ preventScroll: true })
  }

  const handleScreenPaste = (event: ReactClipboardEvent<HTMLCanvasElement>) => {
    if (selection === undefined || activeScreen === undefined) return
    const copiedCells = readSystemScreenClipboard(event.clipboardData)
    if (copiedCells !== undefined) {
      event.preventDefault()
      pasteClipboard(copiedCells)
      return
    }
    const text = event.clipboardData.getData('text/plain')
    if (!text) return
    event.preventDefault()
    const characterColour = typingColourRef.current ?? tools.characterColour
    const pasted = createScreenTextPaste(
      text,
      activeScreen.id,
      project.target.columns,
      project.target.rows,
      selection,
      project.keyboardCharacterBase,
      characterColour,
    )
    if (pasted.commands.length === 0) return
    typingColourRef.current = characterColour
    session.execute(`Paste text on ${activeScreen.name}`, {
      type: 'project/batch',
      commands: pasted.commands,
    })
    moveTypingCursor(pasted.cursor)
  }

  const selectAllScreenCells = useCallback(() => {
    setInteractionMode('select')
    setSelection({
      anchorRow: 0,
      anchorColumn: 0,
      focusRow: project.target.rows - 1,
      focusColumn: project.target.columns - 1,
    })
    canvasRef.current?.focus({ preventScroll: true })
  }, [project.target.columns, project.target.rows])

  useEffect(() => {
    const ownerDocument = canvasRef.current?.ownerDocument
    if (ownerDocument === undefined) {
      return
    }
    const handleDocumentSelectAll = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        (!event.ctrlKey && !event.metaKey) ||
        event.altKey ||
        event.key.toLowerCase() !== 'a'
      ) {
        return
      }
      const target = event.target as HTMLElement | null
      if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) {
        return
      }
      event.preventDefault()
      selectAllScreenCells()
    }
    ownerDocument.addEventListener('keydown', handleDocumentSelectAll)
    return () => {
      ownerDocument.removeEventListener('keydown', handleDocumentSelectAll)
    }
  }, [selectAllScreenCells])

  const handleScreenKeyDown = (
    event: ReactKeyboardEvent<HTMLCanvasElement>,
  ) => {
    if (event.key === 'Escape' && selection !== undefined) {
      event.preventDefault()
      setSelection(undefined)
      return
    }
    if (event.key === 'Delete' && selection !== undefined) {
      event.preventDefault()
      if (!event.repeat) {
        clearSelection()
      }
      return
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      switch (event.key.toLowerCase()) {
        case 'a':
          event.preventDefault()
          selectAllScreenCells()
          return
        case 'c':
        case 'x':
        case 'v':
          // Let the browser supply its clipboard through copy/cut/paste events.
          return
        case 'z':
          event.preventDefault()
          if (event.shiftKey) {
            session.redo()
          } else {
            session.undo()
          }
          return
        case 'y':
          event.preventDefault()
          session.redo()
          return
      }
    }
    if (
      interactionMode !== 'select' ||
      selection === undefined ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.nativeEvent.isComposing
    ) {
      return
    }
    if (
      event.key === 'ArrowUp' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight'
    ) {
      event.preventDefault()
      const nextSelection = moveScreenSelectionByKey(
        selection,
        event.key,
        event.shiftKey,
        project.target.columns,
        project.target.rows,
      )
      setSelection(nextSelection)
      revealTypingCursor({
        row: nextSelection.focusRow,
        column: nextSelection.focusColumn,
      })
      return
    }
    const cursor = singleCellTypingCursor(selection)
    if (cursor === undefined) {
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      moveTypingCursor(nextScreenTypingLine(cursor, project.target.rows))
      return
    }
    if (event.key === 'Backspace') {
      event.preventDefault()
      backspaceAtCursor(cursor)
      return
    }
    const character = vic20ScreenCodeForKeyboardKey(
      event.key,
      project.keyboardCharacterBase,
    )
    if (character !== undefined) {
      event.preventDefault()
      typeCharacterAtCursor(cursor, character, event.key)
    }
  }

  const changeInteractionMode = (mode: 'select' | 'draw') => {
    setInteractionMode(mode)
    if (mode === 'draw') {
      typingColourRef.current = undefined
      setSelection(undefined)
      selectionPointerRef.current = undefined
      selectionDragRef.current = undefined
      setSelectionDragPreview(undefined)
    }
  }

  const extendPaintStroke = (
    cell: ScreenStrokePoint,
    constrain: boolean,
  ) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined) {
      return
    }
    const previousConstrained = stroke.constrained
    const constrained = constrain
      ? constrainScreenStrokeTarget(stroke.origin, cell, stroke.axis)
      : { target: cell, axis: undefined }
    stroke.axis = constrained.axis
    stroke.constrained = constrain
    const start = constrain && !previousConstrained
      ? stroke.origin
      : stroke.lastCell ?? constrained.target
    let changed = false
    for (const paintedCell of screenStrokeCellsBetween(
      start,
      constrained.target,
      stroke.screenColumns,
    )) {
      if (!stroke.cells.has(paintedCell.index)) {
        stroke.cells.set(paintedCell.index, {
          type: 'screen/set-cell',
          screenId: stroke.screenId,
          cellIndex: paintedCell.index,
          ...(stroke.erase
            ? { character: stroke.character }
            : screenAttributesForAffects(stroke.affects, {
                character: stroke.character,
                characterColour: stroke.characterColour,
                multicolour: stroke.multicolour,
              })),
        })
        changed = true
      }
    }
    stroke.lastCell = constrained.target
    if (changed) {
      setPaintPreview(new Map(
        [...stroke.cells.keys()].map((cellIndex) => [
          cellIndex,
          {
            ...(stroke.erase
              ? { character: stroke.character }
              : screenAttributesForAffects(stroke.affects, {
                  character: stroke.character,
                  characterColour: stroke.characterColour,
                  multicolour: stroke.multicolour,
                })),
          },
        ]),
      ))
    }
  }

  const finishPaintStroke = (pointerId: number) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined || stroke.pointerId !== pointerId) {
      return false
    }
    paintStrokeRef.current = undefined
    setPaintPreview(new Map())
    if (stroke.cells.size > 0) {
      session.execute(
        `${stroke.erase ? 'Erase' : `Paint ${describeScreenAffects(stroke.affects)}`} ${stroke.screenName} stroke (${stroke.cells.size} cells)`,
        {
          type: 'project/batch',
          commands: [...stroke.cells.values()],
        },
      )
    }
    return true
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const erase = interactionMode === 'draw' && event.button === 2
    if (event.button !== 0 && !erase) {
      return
    }
    const cell = cellAtPointer(event)
    if (cell === undefined || activeScreen === undefined) {
      return
    }
    event.currentTarget.focus({ preventScroll: true })
    typingColourRef.current = undefined
    if (interactionMode === 'select') {
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      selectionPointerRef.current = event.pointerId
      if (
        selection !== undefined &&
        screenSelectionContainsCell(selection, cell.row, cell.column)
      ) {
        const drag: ScreenSelectionDrag = {
          pointerId: event.pointerId,
          source: selection,
          grabbedRow: cell.row,
          grabbedColumn: cell.column,
          destination: selection,
          copy: isCopyDragModifier(event),
          moved: false,
        }
        selectionDragRef.current = drag
        setSelectionDragPreview(undefined)
        return
      }
      selectionDragRef.current = undefined
      setSelectionDragPreview(undefined)
      setSelection({
        anchorRow: cell.row,
        anchorColumn: cell.column,
        focusRow: cell.row,
        focusColumn: cell.column,
      })
      syncToolsToCell(cell.index)
      return
    }
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setSelection(undefined)
    paintStrokeRef.current = {
      pointerId: event.pointerId,
      screenId: activeScreen.id,
      screenName: activeScreen.name,
      screenColumns: project.target.columns,
      character: screenStrokeCharacterForButton(
        event.button,
        tools.characterIndex,
        project.backgroundCharacter,
      ),
      characterColour: tools.characterColour,
      multicolour: tools.multicolour,
      erase,
      affects,
      origin: { row: cell.row, column: cell.column },
      cells: new Map(),
      axis: undefined,
      constrained: event.ctrlKey || event.metaKey,
    }
    extendPaintStroke(
      { row: cell.row, column: cell.column },
      event.ctrlKey || event.metaKey,
    )
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (
      interactionMode === 'draw' &&
      paintStrokeRef.current?.pointerId === event.pointerId
    ) {
      const cell = cellAtPointer(event)
      if (cell !== undefined) {
        extendPaintStroke(
          { row: cell.row, column: cell.column },
          event.ctrlKey || event.metaKey,
        )
      }
      return
    }
    if (
      interactionMode !== 'select' ||
      selectionPointerRef.current !== event.pointerId
    ) {
      return
    }
    const cell = cellAtPointer(event)
    if (cell !== undefined) {
      const drag = selectionDragRef.current
      if (drag !== undefined) {
        if (
          !drag.moved &&
          cell.row === drag.grabbedRow &&
          cell.column === drag.grabbedColumn
        ) {
          return
        }
        drag.moved = true
        drag.destination = dragScreenSelectionToPointer(
          drag.source,
          drag.grabbedRow,
          drag.grabbedColumn,
          cell.row,
          cell.column,
          project.target.columns,
          project.target.rows,
        )
        drag.copy = isCopyDragModifier(event)
        setSelectionDragPreview({
          selection: drag.destination,
          copy: drag.copy,
        })
        return
      }
      setSelection((current) => current === undefined
        ? current
        : {
            ...current,
            focusRow: cell.row,
            focusColumn: cell.column,
          })
    }
  }

  const finishSelection = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (selectionPointerRef.current !== event.pointerId) {
      return
    }
    const drag = selectionDragRef.current
    if (drag !== undefined && activeScreen !== undefined) {
      const cell = cellAtPointer(event)
      if (
        !drag.moved &&
        cell?.row === drag.grabbedRow &&
        cell.column === drag.grabbedColumn
      ) {
        setSelection(screenSelectionAtCursor({
          row: drag.grabbedRow,
          column: drag.grabbedColumn,
        }))
        syncToolsToCell(
          drag.grabbedRow * project.target.columns + drag.grabbedColumn,
        )
      } else {
        const destination = cell === undefined
          ? drag.destination
          : dragScreenSelectionToPointer(
              drag.source,
              drag.grabbedRow,
              drag.grabbedColumn,
              cell.row,
              cell.column,
              project.target.columns,
              project.target.rows,
            )
        const copy = isCopyDragModifier(event)
        const commands = createDropSelectionCommands(
          hardware,
          activeScreen,
          activeScreen.id,
          project.target.columns,
          project.target.rows,
          drag.source,
          destination,
          copy,
          project.backgroundCharacter,
        )
        if (commands.length > 0) {
          const bounds = normalizeScreenSelection(drag.source)
          const cellCount = bounds.rowCount * bounds.columnCount
          session.execute(
            `${copy ? 'Copy' : 'Move'} ${cellCount} screen cells`,
            { type: 'project/batch', commands },
          )
          setSelection(destination)
        }
      }
    }
    selectionPointerRef.current = undefined
    selectionDragRef.current = undefined
    setSelectionDragPreview(undefined)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const cancelSelection = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (selectionPointerRef.current !== event.pointerId) {
      return
    }
    selectionPointerRef.current = undefined
    selectionDragRef.current = undefined
    setSelectionDragPreview(undefined)
  }

  const finishPointerInteraction = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    if (!finishPaintStroke(event.pointerId)) {
      finishSelection(event)
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const cancelPointerInteraction = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    if (!finishPaintStroke(event.pointerId)) {
      cancelSelection(event)
    }
  }

  if (activeScreen === undefined) {
    return <p>No screen is available.</p>
  }

  return (
    <section className="workspace-panel screen-panel" data-panel-instance={instanceId}>
      <div className="screen-toolbar">
        <div className="screen-toolbar-row">
          <label className="screen-select-control screen-view-control">
            <span>View</span>
            <select
              aria-label="Screen view"
              title="Choose the normal, colour-map, or multicolour-state view"
              value={viewMode}
              onChange={(event) =>
                setViewMode(event.currentTarget.value as ScreenViewMode)
              }
            >
              <option value="normal">Normal</option>
              <option value="colour-map">Colour map</option>
              <option value="mc-state">MC state</option>
            </select>
          </label>
          <label className="screen-select-control">
            <span>Screen</span>
            <select
              aria-label="Active screen"
              title="Choose which project screen to edit"
              value={activeScreenIndex}
              onChange={(event) =>
                setScreenIndex(Number(event.currentTarget.value))
              }
            >
              {project.screens.map((screen, index) => (
                <option key={screen.id} value={index}>{index + 1}</option>
              ))}
            </select>
          </label>
          <div className="zoom-stepper" aria-label="Screen zoom">
            <span>Zoom</span>
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out one step"
              disabled={zoom === SCREEN_ZOOM_STEPS[0]}
              onClick={() => setZoom((current) => stepScreenZoom(current, -1))}
            >
              −
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in one step"
              disabled={zoom === SCREEN_ZOOM_STEPS.at(-1)}
              onClick={() => setZoom((current) => stepScreenZoom(current, 1))}
            >
              +
            </button>
            <button
              className="zoom-reset"
              type="button"
              aria-label="Reset zoom to 1×"
              title="Reset to fitted 1× size"
              disabled={zoom === 1}
              onClick={() => setZoom(1)}
            >
              1×
            </button>
            <output>{zoom}×</output>
          </div>
          <label className="screen-toggle-control" title="Show or hide the character-cell grid">
            <input
              type="checkbox"
              aria-label="Show screen grid"
              checked={showGrid}
              onChange={(event) => setShowGrid(event.currentTarget.checked)}
            />
            <span>Grid</span>
          </label>
          <output className="selection-range" aria-live="polite">
            {selectionDragPreview !== undefined
              ? `${selectionDragPreview.copy ? 'Copy' : 'Move'} to ${
                  describeScreenSelection(selectionDragPreview.selection)
                }`
              : selection === undefined
              ? 'No selection'
              : describeScreenSelection(selection, focusedScreenCharacter)}
          </output>
          <button
            className="screen-select-all-button"
            type="button"
            aria-label="Select entire screen"
            title="Select every cell on the active screen (Ctrl/Cmd+A)"
            onClick={selectAllScreenCells}
          >
            Select All
          </button>
        </div>
        <div className="screen-toolbar-row">
          <div
            className="screen-clipboard-controls"
            aria-label="Screen tools and selection actions"
          >
            <div className="mode-buttons" aria-label="Screen interaction mode">
              <button
                type="button"
                className={interactionMode === 'select' ? 'selected' : undefined}
                aria-pressed={interactionMode === 'select'}
                title="Select a rectangular cell range for clipboard and graphics operations"
                onClick={() => changeInteractionMode('select')}
              >
                Select
              </button>
              <button
                type="button"
                className={interactionMode === 'draw' ? 'selected' : undefined}
                aria-pressed={interactionMode === 'draw'}
                title="Draw with the active cell attributes; right-drag erases"
                onClick={() => changeInteractionMode('draw')}
              >
                Draw
              </button>
            </div>
            <button
              type="button"
              disabled={selection === undefined}
              title="Cut selection (Ctrl+X)"
              onClick={() => copyThroughBrowser(true)}
            >
              Cut
            </button>
            <button
              type="button"
              disabled={selection === undefined}
              title="Copy selection (Ctrl+C)"
              onClick={() => copyThroughBrowser(false)}
            >
              Copy
            </button>
            <div
              className="paste-control"
              aria-label="Paste selection"
              title={clipboard === undefined
                ? 'Copy cells first, or focus the screen and press Ctrl/Cmd+V to paste text'
                : `${clipboard.columns}×${clipboard.rows} screen cells`}
            >
              <button
                type="button"
                disabled={selection === undefined || clipboard === undefined}
                title={`Paste copied screen cells using Affects: ${describeScreenAffects(affects)}; use Ctrl/Cmd+V on the screen for text`}
                onClick={() => pasteClipboard()}
              >
                Paste
              </button>
            </div>
            <button
              type="button"
              disabled={selection === undefined}
              title="Fill selection with the active character, CHAR colour, and MC designation"
              onClick={fillSelection}
            >
              Fill
            </button>
            <button
              type="button"
              disabled={selection === undefined}
              title={`Fill selection with background character ${project.backgroundCharacter} while preserving colour and MC state (Del)`}
              onClick={clearSelection}
            >
              Clear
            </button>
            <button
              className="screen-affects-trigger"
              type="button"
              aria-haspopup="menu"
              aria-expanded={affectsMenu !== undefined}
              title="Choose which attributes Draw, Paste, and Fill change"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                if (affectsMenu !== undefined) {
                  setAffectsMenu(undefined)
                  return
                }
                const bounds = event.currentTarget.getBoundingClientRect()
                setAffectsMenu({
                  ownerDocument: event.currentTarget.ownerDocument,
                  x: bounds.left,
                  y: bounds.bottom + 4,
                })
              }}
            >
              Affects: {describeScreenAffects(affects)}
            </button>
          </div>
          <label
            className="screen-toggle-control"
            title="Set whether selected cells use VIC multicolour interpretation"
          >
            <input
              ref={multicolourCheckboxRef}
              type="checkbox"
              aria-label="Screen cell multicolour"
              aria-checked={mixedMulticolour ? 'mixed' : displayedMulticolour}
              checked={mixedMulticolour ? false : displayedMulticolour}
              onChange={(event) =>
                applyMulticolourToSelection(event.currentTarget.checked)
              }
            />
            <span>MC</span>
          </label>
          <label className="screen-char-colour-control">
            <span
              className="source-colour-swatch"
              style={{
                backgroundColor: mixedCharacterColour
                  ? 'transparent'
                  : palette[displayedCharacterColour],
              }}
            />
            <span>CHAR</span>
            <select
              aria-label="Screen cell CHAR colour"
              title="Set the character colour for the selected cells"
              value={mixedCharacterColour ? '' : displayedCharacterColour}
              style={mixedCharacterColour
                ? undefined
                : paletteColourStyle(palette[displayedCharacterColour])}
              onChange={(event) =>
                applyColourToSelection(Number(event.currentTarget.value))
              }
            >
              {mixedCharacterColour ? <option value="">—</option> : null}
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
          </label>
          <button
            className="screen-sprites-trigger"
            type="button"
            disabled={selection === undefined}
            aria-haspopup="menu"
            aria-expanded={spritesMenu !== undefined}
            title="Lay out or edit the selected cells as graphics"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              if (spritesMenu !== undefined) {
                setSpritesMenu(undefined)
                return
              }
              const bounds = event.currentTarget.getBoundingClientRect()
              setSpritesMenu({
                ownerDocument: event.currentTarget.ownerDocument,
                x: bounds.left,
                y: bounds.bottom + 4,
              })
            }}
          >
            Graphics
          </button>
        </div>
      </div>

      <div
        className="screen-canvas-frame"
        style={{
          backgroundColor: palette[project.registers.border] ?? '#000000',
        }}
      >
        <div
          className="screen-canvas-layer"
          style={{
            '--screen-width': `${zoom * 100}%`,
            '--screen-aspect-ratio': `${nativeWidth} / ${nativeHeight}`,
            '--cell-width': `${100 / viewport.columns}%`,
            '--cell-height': `${100 / viewport.rows}%`,
          } as CSSProperties}
        >
          <canvas
            ref={canvasRef}
            tabIndex={0}
            width={nativeWidth}
            height={nativeHeight}
            aria-label={`${activeScreen.name}, viewport column ${viewport.column}, row ${viewport.row}`}
            title={interactionMode === 'draw'
              ? `Draw with the active attributes; right-drag erases with character ${project.backgroundCharacter}`
              : 'Drag to select cells, or select one cell and type; arrows move the cursor and Shift+arrows extend the selection'}
            data-interaction-mode={interactionMode}
            data-selection-dragging={selectionDragPreview === undefined
              ? undefined
              : selectionDragPreview.copy ? 'copy' : 'move'}
            style={interactionMode === 'draw' ? { cursor: drawCursor } : undefined}
            onKeyDown={handleScreenKeyDown}
            onCopy={handleScreenCopy}
            onCut={(event) => handleScreenCopy(event, true)}
            onPaste={handleScreenPaste}
            onPointerDown={handlePointerDown}
            onContextMenu={(event) => {
              if (interactionMode === 'draw') {
                event.preventDefault()
              }
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={finishPointerInteraction}
            onPointerCancel={cancelPointerInteraction}
            onLostPointerCapture={cancelPointerInteraction}
          />
          {showGrid ? <div className="screen-grid-overlay" aria-hidden="true" /> : null}
          {selectionStyle === undefined ? null : (
            <div
              className="screen-selection-overlay"
              style={selectionStyle}
              aria-hidden="true"
            />
          )}
          {selectionDragStyle === undefined ? null : (
            <div
              className={`screen-selection-drop-preview ${
                selectionDragPreview?.copy ? 'copy' : 'move'
              }`}
              style={selectionDragStyle}
              aria-hidden="true"
            />
          )}
          {focusCellStyle === undefined ? null : (
            <div
              className="screen-selection-focus-cell"
              style={focusCellStyle}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
      <p className="panel-hint">
        Select highlights an inclusive cell range. Its thicker anchor cell is
        the focus character read into synced Character tools. Drag a selected
        range to move it; hold Ctrl/Cmd or Option/Alt while dragging to copy it.
        Draw paints a continuous stroke with the character, CHAR colour, and MC
        attributes enabled by Affects as one undoable hardware transaction.
        With a single cell selected, typing uses the VIC uppercase/graphics map
        starting at character {project.keyboardCharacterBase},
        the current CHAR colour, and Hires state; Enter and arrow keys move the
        cursor, Shift+arrows extend the selection, and Backspace clears the
        previous cell.
        Ctrl/Cmd+V pastes text from other applications at the selection's
        top-left cell as one undoable edit.
        Right-drag erases with background character {project.backgroundCharacter}. Hold Ctrl/Cmd to lock the stroke
        horizontally or vertically from its starting cell.
      </p>

      <details className="viewport-disclosure">
        <summary>
          Viewport: column {viewport.column}, row {viewport.row}, {viewport.columns} ×{' '}
          {viewport.rows} cells
        </summary>
        <fieldset className="viewport-controls">
          <legend>Large logical screen viewport</legend>
          <label>
            <span>Column</span>
            <input
              type="number"
              min="0"
              max={project.target.columns - 1}
              title="First logical-screen column shown in this viewport"
              value={viewport.column}
              onChange={(event) => setViewportColumn(Number(event.currentTarget.value))}
            />
          </label>
          <label>
            <span>Row</span>
            <input
              type="number"
              min="0"
              max={project.target.rows - 1}
              title="First logical-screen row shown in this viewport"
              value={viewport.row}
              onChange={(event) => setViewportRow(Number(event.currentTarget.value))}
            />
          </label>
          <label>
            <span>Columns shown</span>
            <input
              type="number"
              min="1"
              max={Math.min(project.target.columns, MAX_SCREEN_VIEWPORT_COLUMNS)}
              title="Number of logical-screen columns rendered in this viewport"
              value={viewport.columns}
              onChange={(event) => setViewportColumns(Number(event.currentTarget.value))}
            />
          </label>
          <label>
            <span>Rows shown</span>
            <input
              type="number"
              min="1"
              max={Math.min(project.target.rows, MAX_SCREEN_VIEWPORT_ROWS)}
              title="Number of logical-screen rows rendered in this viewport"
              value={viewport.rows}
              onChange={(event) => setViewportRows(Number(event.currentTarget.value))}
            />
          </label>
        </fieldset>
      </details>
      {affectsMenu === undefined ? null : (
        <ScreenAffectsMenu
          ownerDocument={affectsMenu.ownerDocument}
          x={affectsMenu.x}
          y={affectsMenu.y}
          affects={affects}
          onToggle={(affect) =>
            setAffects((current) => toggleScreenAffect(current, affect))
          }
          onClose={closeAffectsMenu}
        />
      )}
      {spritesMenu === undefined ? null : (
        <ScreenSpritesMenu
          ownerDocument={spritesMenu.ownerDocument}
          x={spritesMenu.x}
          y={spritesMenu.y}
          startCharacter={tools.characterIndex}
          onLayout={layoutSpriteSelection}
          onEditAsBitmap={editSelectionAsBitmap}
          onClose={closeSpritesMenu}
        />
      )}
    </section>
  )
}
