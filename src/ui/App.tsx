import { WorkspaceShell } from './WorkspaceShell'
import { EditorToolsProvider } from '../state/EditorToolsContext'

export function App() {
  return (
    <EditorToolsProvider>
      <WorkspaceShell />
    </EditorToolsProvider>
  )
}
