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
  readonly setCharacterIndex: (value: number) => void
  readonly setCharacterColour: (value: number) => void
  readonly setMulticolour: (value: boolean) => void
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
  const setMulticolour = useCallback((value: boolean) => {
    setMulticolourState(value)
  }, [])
  const value = useMemo<EditorTools>(() => ({
    characterIndex,
    characterColour,
    multicolour,
    setCharacterIndex,
    setCharacterColour,
    setMulticolour,
  }), [characterColour, characterIndex, multicolour, setMulticolour])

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
