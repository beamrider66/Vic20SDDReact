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

Independently opened same-origin app tabs and browser windows cannot share that
React tree. Their default `ProjectSessionProvider` therefore connects to a
single module SharedWorker. The worker owns the authoritative `ProjectHistory`,
validates and orders every command, and broadcasts immutable project/history
snapshots to every connected app instance. Undo or redo requested in any window
is consequently reflected in all of them. If SharedWorker construction is not
available, the provider falls back to a local session rather than preventing
the editor from starting.

Only project state, its history, dirty status, and the document-reset epoch cross
this boundary. Selection, viewport, clipboard buffers, and other transient
editor tools remain local to their app instance. A Cut changes character and
colour RAM through a project command, so its visible result does propagate even
though the selection and clipboard that initiated it do not.

The workspace adds tear-out behavior around FlexLayout's native drag manager.
An accepted drop still docks in the main layout or an existing popout. If a tab
drag ends beyond its current browser window with no accepted target, the
workspace creates a window sublayout near the screen-coordinate release point
and moves the existing `TabNode` into it. No panel or project state is cloned.
The built-in popout icon remains available as a fallback.

## Panel instances

Each tab has a stable identifier and a registered component type. The factory
creates a panel from those two values; it does not use global DOM identifiers.
Multiple Character panels can be open simultaneously, docked or popped out.
The Project pane and Screen document are non-closeable singletons: one owns
document metadata and the other is its authoritative work surface.

Background, Border, and Auxiliary are one hardware register block and have one
mutation surface: the compact global ruler on the same toolbar row as the panel
actions. There is no standalone register panel and editors do not duplicate
global register dropdowns. Work panes may show read-only register swatches and
choose which source a pixel references. CHAR remains selectable there because
its colour is per screen cell rather than a global register.

Saved hardware data always comes from `ProjectSession`. Transient editor state
such as zoom, viewport, hover, and screen interaction mode belongs to the mounted
panel instance. Moving a tab to an external window preserves its React state.

The internal rectangular Screen clipboard is also transient state owned by the
singleton Screen panel. It survives docking, popout moves, and switching between
project screens, but it is neither serialized nor added to project history.

Active Screen character, cell CHAR colour, and MC designation are shared
transient selection state. Only the non-closeable primary Character pane exposes
Sync to screen and can follow them. Additional Character panes are closable and
keep an independent character, preview colour, mode, and pixel source. These
choices are not saved hardware state and do not enter project undo history.
Each Character pane also owns its Copy/Paste bitmap buffer and Show grid choice;
its List row selection and bulk Rows clipboard are local too. The Operations
menu is portalled into the pane's owning document so it stays with a popped-out
Character editor. Bitmaps and screen-reference relocations produced by its
actions still enter the shared project history.

## Document and tool-window layout

The default workspace follows the Visual Studio model. The singleton Screen
Editor occupies the central document tabset. Character Editors occupy an
independently resizable tool area, with Project below it. Splitters resize each
region separately. Any editor or tool tab can be docked elsewhere or popped onto
another monitor without merging its React component with a neighbouring panel.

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

- The singleton Project pane exposes editable name and palette, target status,
  and undoable logical resizing.
- One compact Undo/Redo group in the main top toolbar operates on shared history;
  repeated bottom-of-pane history controls are deliberately omitted for now.
- The top ruler is the only UI that can change shared Background, Border, and
  Auxiliary values.
- The toolbar Project menu provides native New, Load, and Save plus separate
  legacy text Import and Export commands; only Character Editor panes can be
  added as multiple instances.
- The single Screen document is non-closeable, dockable, and pop-out capable.
- The primary Character editor is non-closeable and can optionally follow the
  singleton Screen document's active character and cell attributes. Additional
  Character editors are closable independent views and do not show Sync.
- The Screen editor keeps screen selection, viewport, zoom, grid, and Select/Draw
  mode local while sharing character RAM, colour RAM, and VIC registers.
- Tabs can be dragged beyond the browser edge to open a browser-window popout,
  or opened there explicitly with the tabset popout button. They can still be
  renamed and closed where allowed.
- Reset Layout removes only workspace placement data; it does not alter the
  project or its history.

Bitmap and tile panels will join the same registry in their respective migration
stages.
