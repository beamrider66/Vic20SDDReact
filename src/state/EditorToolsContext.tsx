import {
  createContext,
  useCallback,
  useContext,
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
  readonly screenSelectionCharacterIndices: readonly number[]
  readonly setCharacterIndex: (value: number) => void
  readonly setCharacterColour: (value: number) => void
  readonly setMulticolour: (value: boolean) => void
  readonly setScreenSelectionCharacterIndices: (values: readonly number[]) => void
}

const EditorToolsContext = createContext<EditorTools | undefined>(undefined)

export function EditorToolsProvider({ children }: { readonly children: ReactNode }) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const [characterIndex, setCharacterIndex] = useState(0)
  const [characterColour, setCharacterColour] = useState(
    hardware.character.initialForeground,
  )
  const [multicolour, setMulticolourState] = useState(false)
  const [screenSelectionCharacterIndices, setScreenSelectionCharactersState] =
    useState<readonly number[]>([])
  const setMulticolour = useCallback((value: boolean) => {
    setMulticolourState(value)
  }, [])
  const setScreenSelectionCharacterIndices = useCallback(
    (values: readonly number[]) => {
      const normalized = [...new Set(values)].sort((left, right) => left - right)
      setScreenSelectionCharactersState((current) =>
        current.length === normalized.length &&
        current.every((value, index) => value === normalized[index])
          ? current
          : normalized,
      )
    },
    [],
  )
  const value = useMemo<EditorTools>(() => ({
    characterIndex,
    characterColour,
    multicolour,
    screenSelectionCharacterIndices,
    setCharacterIndex,
    setCharacterColour,
    setMulticolour,
    setScreenSelectionCharacterIndices,
  }), [
    characterColour,
    characterIndex,
    multicolour,
    screenSelectionCharacterIndices,
    setMulticolour,
    setScreenSelectionCharacterIndices,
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
