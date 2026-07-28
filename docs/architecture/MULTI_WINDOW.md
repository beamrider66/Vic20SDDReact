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
global DOM identifier. Multiple Project or VIC register panels can therefore be
open simultaneously, docked or popped out.

Saved hardware data always comes from `ProjectSession`. Transient editor state
such as future zoom, scroll, hover, and selection belongs to the mounted panel
instance. Moving a tab to an external window preserves its React state.

## Layout persistence

Workspace layout is versioned and stored under its own local-storage key. It is
not part of the VIC project file and is never added to project undo/redo. The
stored model includes tab instances, docking, and popout geometry. Invalid or
unreadable layout data falls back to the default two-panel workspace.

On startup, browsers may block automatic restoration of external windows because
it is not initiated by a user gesture. In that case FlexLayout degrades those
tabs to in-page floating panels. A user-triggered popout can then be moved to
another monitor. Browser window-management permission may be needed to restore
positions directly onto a secondary display.

## Current shell

- Project panels expose target status, undoable logical resizing, undo, and redo.
- Register panels expose shared Background, Border, and Auxiliary values plus
  undo and redo.
- The toolbar can create multiple instances of any registered panel type.
- Character editor panels keep character selection, interpretation mode, paint
  source, preview foreground, and zoom local to each instance while sharing
  character bytes and VIC registers.
- Tabs can be dragged, renamed, closed where allowed, or popped into a browser
  window using the tabset popout button.
- Reset Layout removes only workspace placement data; it does not alter the
  project or its history.

Screen, bitmap, and tile panels will join the same registry in their respective
migration stages.
