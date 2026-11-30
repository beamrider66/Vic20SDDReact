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
import {
  downloadLegacyProjectFile,
  downloadMinigrafikFile,
  downloadProjectFile,
  legacyProjectNameFromFileName,
} from './projectFiles'

interface ProjectFileWritable {
  write(data: string): Promise<void>
  close(): Promise<void>
  abort?(): Promise<void>
}

interface NativeProjectFileHandle {
  readonly name: string
  getFile(): Promise<File>
  createWritable(): Promise<ProjectFileWritable>
}

interface NativeProjectPickerWindow extends Window {
  showOpenFilePicker?: (options: {
    multiple: false
    types: Array<{
      description: string
      accept: Record<string, string[]>
    }>
  }) => Promise<NativeProjectFileHandle[]>
}

export function ProjectMenu() {
  const session = useProjectSession()
  const { isDirty, project } = useProjectSessionSnapshot()
  const containerRef = useRef<HTMLDivElement>(null)
  const nativeFileInputRef = useRef<HTMLInputElement>(null)
  const legacyFileInputRef = useRef<HTMLInputElement>(null)
  const minigrafikFileInputRef = useRef<HTMLInputElement>(null)
  const openedNativeFileHandleRef = useRef<NativeProjectFileHandle | null>(null)
  const [openedNativeFileName, setOpenedNativeFileName] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const clearOpenedNativeFile = () => {
    openedNativeFileHandleRef.current = null
    setOpenedNativeFileName(null)
  }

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
    clearOpenedNativeFile()
  }

  const saveProject = async (ownerDocument: Document) => {
    const ownerWindow = ownerDocument.defaultView
    let saveName = project.name.trim()
    if (saveName === DEFAULT_PROJECT_NAME && openedNativeFileName === null) {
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
      const openedFileHandle = openedNativeFileHandleRef.current
      if (openedFileHandle !== null) {
        const { serializeProjectFile } = await import('../io/native/projectFile')
        const writable = await openedFileHandle.createWritable()
        try {
          await writable.write(serializeProjectFile(projectToSave))
          await writable.close()
        } catch (error) {
          await writable.abort?.()
          throw error
        }
      } else {
        await downloadProjectFile(
          ownerDocument,
          projectToSave,
          openedNativeFileName ?? undefined,
        )
      }
      session.markSaved()
    } catch (error) {
      ownerWindow?.alert(
        error instanceof Error ? error.message : 'Unable to save project file.',
      )
    }
  }

  const loadNativeProjectFile = async (
    file: File,
    ownerDocument: Document,
    fileHandle: NativeProjectFileHandle | null,
  ) => {
    const ownerWindow = ownerDocument.defaultView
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
      openedNativeFileHandleRef.current = fileHandle
      setOpenedNativeFileName(fileHandle?.name ?? file.name)
    } catch (error) {
      ownerWindow?.alert(
        error instanceof Error ? error.message : 'Unable to load project file.',
      )
    }
  }

  const loadProject = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (file !== undefined) {
      await loadNativeProjectFile(file, input.ownerDocument, null)
    }
  }

  const pickNativeProjectFile = async (ownerDocument: Document) => {
    const ownerWindow = ownerDocument.defaultView as NativeProjectPickerWindow | null
    if (ownerWindow?.showOpenFilePicker === undefined) {
      nativeFileInputRef.current?.click()
      return
    }
    try {
      const [fileHandle] = await ownerWindow.showOpenFilePicker({
        multiple: false,
        types: [{
          description: 'VIC-20 SDD project',
          accept: { 'application/json': ['.json'] },
        }],
      })
      if (fileHandle !== undefined) {
        await loadNativeProjectFile(
          await fileHandle.getFile(),
          ownerDocument,
          fileHandle,
        )
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return
      }
      ownerWindow?.alert(
        error instanceof Error ? error.message : 'Unable to load project file.',
      )
    }
  }

  const importLegacyProject = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (file === undefined) {
      return
    }
    const ownerWindow = input.ownerDocument.defaultView
    try {
      const { parseLegacyProject } = await import(
        '../io/legacy/parseLegacyProject'
      )
      const imported = parseLegacyProject(await file.text(), {
        projectName: legacyProjectNameFromFileName(file.name),
      })
      if (
        isDirty &&
        ownerWindow !== null &&
        !ownerWindow.confirm(
          `Import legacy project "${imported.project.name}"? The current project and its undo history will be replaced.`,
        )
      ) {
        return
      }
      session.startNewProject(imported.project)
      clearOpenedNativeFile()
      if (imported.warnings.length > 0) {
        ownerWindow?.console.warn(
          'Legacy project imported with warnings:',
          ...imported.warnings,
        )
      }
    } catch (error) {
      ownerWindow?.alert(
        error instanceof Error
          ? error.message
          : 'Unable to import legacy project file.',
      )
    }
  }

  const exportLegacyProject = async (ownerDocument: Document) => {
    try {
      await downloadLegacyProjectFile(ownerDocument, project)
    } catch (error) {
      ownerDocument.defaultView?.alert(
        error instanceof Error
          ? error.message
          : 'Unable to export legacy project file.',
      )
    }
  }

  const startMinigrafikMode = async (ownerDocument: Document) => {
    const ownerWindow = ownerDocument.defaultView
    if (!ownerWindow?.confirm(
      'Start a new MINIGRAFIK drawing? This resets all screens to 20 × 12, switches to 8 × 16 characters, and clears characters 16–255.',
    )) {
      return
    }
    const { createMinigrafikProject } = await import('../io/minigrafik')
    session.execute('Start MINIGRAFIK mode', {
      type: 'project/replace',
      project: createMinigrafikProject(project),
    })
    clearOpenedNativeFile()
  }

  const exportMinigrafik = async (ownerDocument: Document) => {
    try {
      await downloadMinigrafikFile(ownerDocument, project)
    } catch (error) {
      ownerDocument.defaultView?.alert(
        error instanceof Error ? error.message : 'Unable to export MINIGRAFIK file.',
      )
    }
  }

  const loadMinigrafik = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (file === undefined) {
      return
    }
    const ownerWindow = input.ownerDocument.defaultView
    try {
      const { parseMinigrafikProject } = await import('../io/minigrafik')
      const loadedProject = parseMinigrafikProject(
        await file.arrayBuffer(),
        legacyProjectNameFromFileName(file.name),
      )
      if (
        isDirty &&
        ownerWindow !== null &&
        !ownerWindow.confirm(
          `Load MINIGRAFIK drawing "${loadedProject.name}"? The current project and its undo history will be replaced.`,
        )
      ) {
        return
      }
      session.startNewProject(loadedProject)
      clearOpenedNativeFile()
    } catch (error) {
      ownerWindow?.alert(
        error instanceof Error ? error.message : 'Unable to load MINIGRAFIK file.',
      )
    }
  }

  return (
    <div ref={containerRef} className="project-menu-control">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={isDirty ? 'Project commands (unsaved changes)' : 'Project commands'}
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
            title="Create a new Untitled project"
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
            title="Load a native VIC-20 SDD project file"
            onClick={(event) => {
              setOpen(false)
              void pickNativeProjectFile(event.currentTarget.ownerDocument)
            }}
          >
            Load...
          </button>
          <button
            role="menuitem"
            type="button"
            title="Save the complete project as a native JSON file"
            onClick={(event) => {
              setOpen(false)
              void saveProject(event.currentTarget.ownerDocument)
            }}
          >
            Save
          </button>
          <div className="project-menu-separator" role="separator" />
          <button
            role="menuitem"
            type="button"
            title="Import an assembler-like project from the legacy editor"
            onClick={() => {
              setOpen(false)
              legacyFileInputRef.current?.click()
            }}
          >
            Import legacy...
          </button>
          <button
            role="menuitem"
            type="button"
            title="Export code-friendly $NN .byte data"
            onClick={(event) => {
              setOpen(false)
              void exportLegacyProject(event.currentTarget.ownerDocument)
            }}
          >
            Export legacy...
          </button>
          <div className="project-menu-separator" role="separator" />
          <button
            role="menuitem"
            type="button"
            title="Reset the project to MINIGRAFIK's 160 × 192 bitmap layout"
            onClick={(event) => {
              setOpen(false)
              void startMinigrafikMode(event.currentTarget.ownerDocument)
            }}
          >
            New MINIGRAFIK drawing...
          </button>
          <button
            role="menuitem"
            type="button"
            title="Load and validate a MINIGRAFIK VIC-20 PRG"
            onClick={() => {
              setOpen(false)
              minigrafikFileInputRef.current?.click()
            }}
          >
            Load MINIGRAFIK...
          </button>
          <button
            role="menuitem"
            type="button"
            title="Export Screen 1 as a MINIGRAFIK-compatible VIC-20 PRG"
            onClick={(event) => {
              setOpen(false)
              void exportMinigrafik(event.currentTarget.ownerDocument)
            }}
          >
            Export MINIGRAFIK...
          </button>
        </div>
      ) : null}
      <input
        ref={nativeFileInputRef}
        className="visually-hidden"
        type="file"
        accept=".json,application/json"
        aria-label="Load native VIC-20 project file"
        onChange={(event) => void loadProject(event)}
      />
      <input
        ref={legacyFileInputRef}
        className="visually-hidden"
        type="file"
        accept=".txt,.asm,text/plain"
        aria-label="Import legacy VIC-20 project file"
        onChange={(event) => void importLegacyProject(event)}
      />
      <input
        ref={minigrafikFileInputRef}
        className="visually-hidden"
        type="file"
        accept=".prg,application/octet-stream"
        aria-label="Load MINIGRAFIK VIC-20 PRG"
        onChange={(event) => void loadMinigrafik(event)}
      />
    </div>
  )
}
