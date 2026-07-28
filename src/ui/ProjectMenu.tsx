import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  createDefaultProject,
  DEFAULT_PROJECT_NAME,
} from '../domain/project'
import type { ProjectState } from '../domain/types'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'
import { downloadProjectFile } from './projectFiles'

export function ProjectMenu() {
  const session = useProjectSession()
  const { isDirty, project } = useProjectSessionSnapshot()
  const containerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) {
      return
    }
    const ownerDocument = containerRef.current?.ownerDocument
    if (ownerDocument === undefined) {
      return
    }
    const closeOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
      }
    }
    ownerDocument.addEventListener('pointerdown', closeOutside)
    ownerDocument.addEventListener('keydown', closeOnEscape)
    return () => {
      ownerDocument.removeEventListener('pointerdown', closeOutside)
      ownerDocument.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  const startNewProject = (ownerDocument: Document) => {
    const ownerWindow = ownerDocument.defaultView
    if (ownerWindow === null) {
      return
    }
    if (isDirty && !ownerWindow.confirm(
      'Create a new Untitled project? The current project and its undo history will be replaced.',
    )) {
      return
    }
    session.startNewProject(createDefaultProject())
  }

  const saveProject = async (ownerDocument: Document) => {
    const ownerWindow = ownerDocument.defaultView
    let saveName = project.name.trim()
    if (saveName === DEFAULT_PROJECT_NAME) {
      const enteredName = ownerWindow?.prompt(
        'Name this project before saving.',
        '',
      )
      if (enteredName === undefined || enteredName === null) {
        return
      }
      saveName = enteredName.trim()
      if (saveName.length === 0) {
        ownerWindow?.alert('A project name is required.')
        return
      }
      session.execute('Rename project', {
        type: 'project/rename',
        name: saveName,
      })
    }
    const projectToSave = structuredClone(project) as ProjectState
    projectToSave.name = saveName
    try {
      await downloadProjectFile(ownerDocument, projectToSave)
      session.markSaved()
    } catch (error) {
      ownerWindow?.alert(
        error instanceof Error ? error.message : 'Unable to save project file.',
      )
    }
  }

  const loadProject = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (file === undefined) {
      return
    }
    const ownerWindow = input.ownerDocument.defaultView
    try {
      const { parseProjectFile } = await import('../io/native/projectFile')
      const loadedProject = parseProjectFile(await file.text())
      if (
        isDirty &&
        ownerWindow !== null &&
        !ownerWindow.confirm(
          `Load "${loadedProject.name}"? The current project and its undo history will be replaced.`,
        )
      ) {
        return
      }
      session.startNewProject(loadedProject)
    } catch (error) {
      ownerWindow?.alert(
        error instanceof Error ? error.message : 'Unable to load project file.',
      )
    }
  }

  return (
    <div ref={containerRef} className="project-menu-control">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        Project{isDirty ? ' *' : ''}{' '}
        <span className="project-menu-chevron" aria-hidden="true" />
      </button>
      {open ? (
        <div className="project-menu" role="menu" aria-label="Project commands">
          <button
            role="menuitem"
            type="button"
            onClick={(event) => {
              setOpen(false)
              startNewProject(event.currentTarget.ownerDocument)
            }}
          >
            New...
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false)
              fileInputRef.current?.click()
            }}
          >
            Load...
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={(event) => {
              setOpen(false)
              void saveProject(event.currentTarget.ownerDocument)
            }}
          >
            Save
          </button>
        </div>
      ) : null}
      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept=".json,application/json"
        aria-label="Load native VIC-20 project file"
        onChange={(event) => void loadProject(event)}
      />
    </div>
  )
}
