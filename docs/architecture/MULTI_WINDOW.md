# Multi-window workspace

Status: implemented shell

## One project session

`ProjectSessionProvider` remains above the entire workspace. Docked tabs and
browser-window popouts render inside that one React tree, so every panel reads
the same immutable project snapshot and sends commands to the same chronological
history. A popout never constructs another project store.

FlexLayout implements external windows with React portals. This makes the
external window another presentation surface for the existing application rather
than a separately synchronized application. It also means future editor code
must obtain `document`, `window`, and observers from the panel's owning element
instead of assuming the main browser document.

## Panel instances

Each tab has a stable identifier and a registered component type. The factory
creates a panel from those two values; it does not use a singleton component or
global DOM identifier. Multiple Project or editor panels can therefore be open
simultaneously, docked or popped out.

The VIC register panel is deliberately a singleton because it represents one
hardware register block. It remains dockable and can be popped onto another
monitor, but it cannot be closed or duplicated. Project and editor views may
have multiple instances because they present different views of shared data.

This singleton rule applies to the hardware state and the standalone tool panel,
not to the controls themselves. Work-focused editors may embed a compact
`VicRegisterControls` view so colours are available where they are used. Every
embedded view remains bound to the same singleton register values. The current
standalone register panel is retained as a useful migration reference, but is
not expected to be the primary final presentation.

Saved hardware data always comes from `ProjectSession`. Transient editor state
such as zoom, viewport, hover, and screen interaction mode belongs to the mounted
panel instance. Moving a tab to an external window preserves its React state.

Active character, cell CHAR colour, MC designation, and pixel paint source are
shared transient editor tools. They coordinate separate Screen and Character
panes, including when those panes are on different monitors, but they are not
saved hardware state and do not enter project undo history.

## Document and tool-window layout

The default workspace follows the Visual Studio model. Screen Editors open in a
central document tabset. Character Editors occupy an independently resizable tool
area, with Project and the singleton VIC register tool below it. Splitters resize
each region separately. Any editor or tool tab can be docked elsewhere or popped
onto another monitor without merging its React component with a neighbouring
panel.

## Layout persistence

Workspace layout is versioned and stored under its own local-storage key. It is
not part of the VIC project file and is never added to project undo/redo. The
stored model includes tab instances, docking, and popout geometry. Invalid or
unreadable layout data falls back to the default workspace.

On startup, browsers may block automatic restoration of external windows because
it is not initiated by a user gesture. In that case FlexLayout degrades those
tabs to in-page floating panels. A user-triggered popout can then be moved to
another monitor. Browser window-management permission may be needed to restore
positions directly onto a secondary display.

## Current shell

- Project panels expose target status, undoable logical resizing, undo, and redo.
- The register tool panel exposes shared Background, Border, and Auxiliary values
  plus undo and redo.
- The toolbar can create multiple Project, Character Editor, and Screen Editor
  instances.
- The single VIC register panel is non-closeable, dockable, and pop-out capable.
- Character editor panels provide a visual 256-character palette and pixel
  editor. Zoom remains local; active character and paint attributes coordinate
  with Screen Editors through shared transient tools.
- Screen editor panels keep screen selection, viewport, zoom, grid, and Draw/Pick
  mode local while sharing character RAM, colour RAM, and VIC registers.
- Tabs can be dragged, renamed, closed where allowed, or popped into a browser
  window using the tabset popout button.
- Reset Layout removes only workspace placement data; it does not alter the
  project or its history.

Bitmap and tile panels will join the same registry in their respective migration
stages.
