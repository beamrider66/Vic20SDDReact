import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { getHardwareProfile } from '../hardware'
import { useProjectSessionSnapshot } from './ProjectSessionContext'

export interface EditorTools {
  readonly characterIndex: number
  readonly characterColour: number
  readonly multicolour: boolean
  readonly screenCellFocused: boolean
  readonly screenSelectionCells: readonly ScreenSelectionCellToolState[]
  readonly setCharacterIndex: (value: number) => void
  readonly setCharacterColour: (value: number) => void
  readonly setMulticolour: (value: boolean) => void
  readonly setScreenCellFocused: (value: boolean) => void
  readonly setScreenSelectionCells: (
    values: readonly ScreenSelectionCellToolState[],
  ) => void
}

export interface ScreenSelectionCellToolState {
  readonly characterIndex: number
  readonly multicolour: boolean
}

const EditorToolsContext = createContext<EditorTools | undefined>(undefined)

export function EditorToolsProvider({ children }: { readonly children: ReactNode }) {
  const { documentEpoch, project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const [characterIndex, setCharacterIndex] = useState(0)
  const [characterColour, setCharacterColour] = useState(
    hardware.character.initialForeground,
  )
  const [multicolour, setMulticolourState] = useState(false)
  const [screenCellFocused, setScreenCellFocused] = useState(false)
  const [screenSelectionCells, setScreenSelectionCellsState] =
    useState<readonly ScreenSelectionCellToolState[]>([])
  const setMulticolour = useCallback((value: boolean) => {
    setMulticolourState(value)
  }, [])
  const setScreenSelectionCells = useCallback(
    (values: readonly ScreenSelectionCellToolState[]) => {
      const normalized = values.map((value) => ({ ...value }))
      setScreenSelectionCellsState((current) =>
        current.length === normalized.length && current.every(
          (value, index) =>
            value.characterIndex === normalized[index]?.characterIndex &&
            value.multicolour === normalized[index]?.multicolour,
        )
          ? current
          : normalized,
      )
    },
    [],
  )
  useEffect(() => {
    setCharacterIndex(0)
    setCharacterColour(hardware.character.initialForeground)
    setMulticolourState(false)
    setScreenCellFocused(false)
    setScreenSelectionCellsState([])
  }, [documentEpoch, hardware.character.initialForeground])
  const value = useMemo<EditorTools>(() => ({
    characterIndex,
    characterColour,
    multicolour,
    screenCellFocused,
    screenSelectionCells,
    setCharacterIndex,
    setCharacterColour,
    setMulticolour,
    setScreenCellFocused,
    setScreenSelectionCells,
  }), [
    characterColour,
    characterIndex,
    multicolour,
    screenCellFocused,
    screenSelectionCells,
    setMulticolour,
    setScreenSelectionCells,
  ])

  return (
    <EditorToolsContext.Provider value={value}>
      {children}
    </EditorToolsContext.Provider>
  )
}

export function useEditorTools(): EditorTools {
  const tools = useContext(EditorToolsContext)
  if (tools === undefined) {
    throw new Error('useEditorTools must be used inside EditorToolsProvider')
  }
  return tools
}
