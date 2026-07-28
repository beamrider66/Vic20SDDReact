import {
  createContext,
  useContext,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { createDefaultProject } from '../domain/project'
import type { ProjectState } from '../domain/types'
import {
  ProjectSession,
  type ProjectSessionApi,
  type ProjectSessionSnapshot,
} from './ProjectSession'
import { SharedProjectSession } from './SharedProjectSession'

const ProjectSessionContext = createContext<ProjectSessionApi | undefined>(undefined)

let browserProjectSession: ProjectSessionApi | undefined

function getBrowserProjectSession(): ProjectSessionApi {
  if (browserProjectSession !== undefined) {
    return browserProjectSession
  }
  const initialProject = createDefaultProject()
  if (typeof SharedWorker === 'undefined') {
    browserProjectSession = new ProjectSession(initialProject)
    return browserProjectSession
  }
  try {
    const worker = new SharedWorker(
      new URL('./ProjectSession.worker.ts', import.meta.url),
      { type: 'module', name: 'vic20-sdd-project-session-v2' },
    )
    browserProjectSession = new SharedProjectSession(initialProject, worker.port)
  } catch {
    browserProjectSession = new ProjectSession(initialProject)
  }
  return browserProjectSession
}

export interface ProjectSessionProviderProps {
  readonly children: ReactNode
  readonly initialProject?: ProjectState
  readonly session?: ProjectSessionApi
}

export function ProjectSessionProvider({
  children,
  initialProject,
  session,
}: ProjectSessionProviderProps) {
  const sessionRef = useRef<ProjectSessionApi | undefined>(undefined)
  sessionRef.current ??= session ?? (
    initialProject === undefined
      ? getBrowserProjectSession()
      : new ProjectSession(initialProject)
  )

  return (
    <ProjectSessionContext.Provider value={sessionRef.current}>
      {children}
    </ProjectSessionContext.Provider>
  )
}

export function useProjectSession(): ProjectSessionApi {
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
