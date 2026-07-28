import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { PixelColourSource } from '../domain/types'

export interface EditorTools {
  readonly characterIndex: number
  readonly characterColour: number
  readonly multicolour: boolean
  readonly pixelSource: PixelColourSource
  readonly setCharacterIndex: (value: number) => void
  readonly setCharacterColour: (value: number) => void
  readonly setMulticolour: (value: boolean) => void
  readonly setPixelSource: (value: PixelColourSource) => void
}

const EditorToolsContext = createContext<EditorTools | undefined>(undefined)

export function EditorToolsProvider({ children }: { readonly children: ReactNode }) {
  const [characterIndex, setCharacterIndex] = useState(0)
  const [characterColour, setCharacterColour] = useState(1)
  const [multicolour, setMulticolourState] = useState(false)
  const [pixelSource, setPixelSource] = useState<PixelColourSource>('character')
  const setMulticolour = useCallback((value: boolean) => {
    setMulticolourState(value)
    if (!value) {
      setPixelSource((current) =>
        current === 'background' || current === 'character'
          ? current
          : 'character',
      )
    }
  }, [])
  const value = useMemo<EditorTools>(() => ({
    characterIndex,
    characterColour,
    multicolour,
    pixelSource,
    setCharacterIndex,
    setCharacterColour,
    setMulticolour,
    setPixelSource,
  }), [characterColour, characterIndex, multicolour, pixelSource, setMulticolour])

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
