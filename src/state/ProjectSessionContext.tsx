import {
  createContext,
  useContext,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { createDefaultProject } from '../domain/project'
import type { ProjectState } from '../domain/types'
import { ProjectSession, type ProjectSessionSnapshot } from './ProjectSession'

const ProjectSessionContext = createContext<ProjectSession | undefined>(undefined)

export interface ProjectSessionProviderProps {
  readonly children: ReactNode
  readonly initialProject?: ProjectState
  readonly session?: ProjectSession
}

export function ProjectSessionProvider({
  children,
  initialProject,
  session,
}: ProjectSessionProviderProps) {
  const sessionRef = useRef<ProjectSession | undefined>(undefined)
  sessionRef.current ??= session ?? new ProjectSession(initialProject ?? createDefaultProject())

  return (
    <ProjectSessionContext.Provider value={sessionRef.current}>
      {children}
    </ProjectSessionContext.Provider>
  )
}

export function useProjectSession(): ProjectSession {
  const session = useContext(ProjectSessionContext)
  if (session === undefined) {
    throw new Error('useProjectSession must be used inside ProjectSessionProvider')
  }
  return session
}

export function useProjectSessionSnapshot(): ProjectSessionSnapshot {
  const session = useProjectSession()
  return useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  )
}
