# Migration status

Last updated: 16 September 2026

## Current milestone

Stage 0 and Stage 1 are complete. Stage 2's multi-window shell is integrated
with the first Stage 3 Character and Screen editors; automated popup testing
remains open. The domain model supports larger logical screens and an explicit
hardware-profile boundary.
The first Stage 4 bitmap slice is now integrated.

## Completed

- Created the React, TypeScript, Vite, and Vitest project scaffold.
- Pinned current stable dependency versions and generated the npm lockfile.
- Documented the legacy feature inventory and text-format grammar.
- Added a durable minimal legacy compatibility fixture.
- Implemented the versioned VIC project aggregate.
- Implemented the standard hardware-safe PAL/NTSC target profile.
- Implemented global Background, Border, and Auxiliary registers.
- Implemented per-cell character colour and MC mode as a colour-RAM nibble.
- Implemented hires and MC character pixel painting with VIC selector semantics.
- Implemented complete-project hardware validation.
- Implemented typed commands for initial document mutations.
- Implemented atomic batch commands.
- Implemented one chronological patch-based undo/redo history.
- Exposed snapshots as deeply read-only and runtime-frozen.
- Implemented the initial legacy settings, character, screen, colour, and RLE
  parser.
- Implemented legacy export for decimal, two hexadecimal syntaxes, binary, RLE,
  and multiple screens.
- Added semantic legacy import/export round-trip coverage, including signed
  bitwise bitmap rows, VIC ROM fallback for omitted characters, and low-nibble
  repair for invalid old colour bytes. Non-fatal compatibility warnings go to
  the importing window's console rather than a blocking alert.
- Restored the legacy five-screen workspace: New creates Screens 1–5, legacy
  import reconstructs omitted empty slots without collapsing numbered gaps, and
  legacy export continues to omit unused screens for compact source.
- Implemented the versioned native JSON project schema and migration boundary.
- Implemented and tested IndexedDB and in-memory project repositories as the
  persistence foundation.
- Implemented debounced autosave, recovery, flush, disposal, and error handling;
  live SharedWorker hookup remains a later integration slice.
- Bounded global history by entry count and estimated patch memory.
- Implemented the React external-store session shared by all future panels.
- Added working shared BG, Border, and AUX controls with global undo/redo.
- Made tile and ambient-character sections explicit deferred-import warnings.
- Recorded the command-gated state architecture decision.
- Removed the former 22-by-23 logical screen restriction while retaining it as
  the VIC-20 default viewport.
- Added undoable logical screen resizing to the current browser shell.
- Added a `HardwareProfile` contract and the VIC-20 implementation for machine
  register, character, colour-cell, and pixel-selector rules.
- Migrated native schema 1 projects to schema 2 with explicit `vic20` hardware.
- Migrated native schema 2 projects to schema 3 with an explicit saved display
  palette, defaulting PAL and NTSC projects to the matching VICE Mike palette.
- Migrated native schema 3 projects to schema 4 with an explicit saved
  background character, defaulting older projects to VIC space (32).
- Migrated native schema 5 projects to schema 6 with a saved keyboard character
  base, defaulting older projects to 0.
- Integrated FlexLayout with dockable, draggable, and external-window panels.
- Added tab tear-out: releasing a dragged tab beyond its current browser window
  opens that existing panel in a native FlexLayout popout near the release point.
  Valid drops into the main layout or another popout continue to dock normally.
- Added a same-origin SharedWorker project authority for independently loaded
  browser tabs and windows. Commands, cut/paste results, register changes, and
  global undo/redo now propagate from one validated history to every connected
  app instance; FlexLayout portal popouts continue sharing their provider
  directly.
- Kept one shared project session and global history above every panel instance.
- Added a typed panel registry with singleton Project and Screen panes plus
  multiple independent Character editor instances.
- Made undo and redo available from work panels, including popouts.
- Consolidated Undo and Redo into one compact global top-toolbar control instead
  of repeating large history buttons at the bottom of every work pane.
- Added a top-toolbar Help dialog rendered directly from the durable user guide,
  with Getting started first and complete workspace, editor, shortcut, file,
  multi-window, hardware-model, and troubleshooting coverage.
- Versioned and persisted layout independently from native project data.
- Added a same-origin popout host and a recoverable default-layout reset.
- Recorded the portal-based multi-window architecture decision.
- Added the first character editor panel with per-instance character selection,
  hires/MC interpretation, paint source, preview CHAR colour, and zoom.
- Kept character bitmap painting and shared register changes in global undo/redo.
- Imported the VICE VIC-20 Mike PAL, Mike NTSC, Colodore, VICE, and PALette
  6561-101_v1 palettes, while retaining the old editor's Original palette.
- Added an undoable project palette selector and used VICE's canonical colour
  names in colour controls. The compact global controls colour the dropdown
  itself instead of placing a redundant swatch beside it.
- Documented why small character grids use semantic DOM controls while large
  screen and bitmap surfaces will use incremental Canvas 2D.
- Replaced the temporary standalone/embedded register controls with one compact
  global ruler beside the workspace panel actions.
- Enforced the Canvas 2D Screen editor as a non-closeable singleton with local viewport, zoom,
  selected screen, character, CHAR colour, and MC cell designation.
- Rendered hires and multicolour screen cells from the active hardware profile,
  colour RAM, character bytes, and singleton registers.
- Rendered the area surrounding the visible Screen canvas from the active VIC
  Border register and selected display palette.
- Bounded each Canvas viewport independently from larger logical screen geometry.
- Made New and imported screens open at their complete logical geometry when it
  fits the safe Canvas viewport; larger documents use the largest bounded
  top-left viewport instead of appearing cropped to 22×23.
- Made complete cell painting one hardware-valid global undo transaction.
- Reorganized the default workspace as a Visual Studio-style central Screen
  document with independently resizable Character and Project tools.
- Preserved independent popout support so Screen and Character panes can occupy
  separate monitors.
- Added shared transient Screen character, CHAR colour, and MC selection without
  polluting project files or history; pixel source remains Character-pane local.
- Added a visual 256-character palette backed by one pixel-buffer render.
- Replaced primary numeric cell tools with colour swatches, Hires/MC buttons,
  shared active-character feedback, and local Select/Draw modes.
- Moved large-screen viewport coordinates into a secondary disclosure.
- Ported the complete legacy upper-case/graphics VIC-20 ROM into the hardware
  layer and verified it byte-for-byte against the original source.
- Seeded standard new projects with editable ROM characters and a top-left
  READY starter screen. Legacy import uses the same ROM fallback before applying the
  character bytes actually present in the old file.
- Made the profile-owned initial CHAR preview colour contrast with the initial
  Background register and warn when a user deliberately makes them equal.
- Applied that profile-owned VIC blue foreground to every cell in new, added,
  and expanded screens, as well as the initial focused paint tool. Selecting an
  untouched Screen cell therefore retains the expected blue drawing colour.
- Made the primary Character editor non-closeable and the only Character view
  with Sync to screen. Additional Character editors are closable independent
  views with the inapplicable Sync control hidden.
- Moved the focused Character controls into a vertical tool strip beside the
  bitmap, removing the narrow-pane horizontal control scrollbar.
- Split the lower Character-set browser into Grid and List tabs. The List ports
  the useful legacy Index, Original, PETSCII, Modified, and project-wide Count
  columns.
- Decoupled the lower Character-set browser from screen-cell CHAR colour and
  focused-editor mode. Grid and List use the live global BG/Border/AUX register
  colours and a neutral-grey CHAR colour. Each List row groups Hires and MC
  interpretations closely together for both the original ROM and modified
  bitmap, avoiding a selector that could be mistaken for a saved attribute.
- Made Select Screen Selection derive each referenced character's Hires/MC usage
  from the selected colour-RAM cells for the compact Grid preview. These choices
  are local to the Character pane and never enter project data or history.
- Added legacy-style Character List row selection: plain click replaces the
  selection, Ctrl/Cmd-click adds a row, and Shift-click fills the range while
  retaining a distinct focused character. Condensed rows and glyph previews
  expose substantially more of the 256-character list at once.
- Ported the legacy bulk Character Rows operations into a space-saving
  Operations dropdown beside the Character set views: Revert, Invert, Clear,
  Copy/Paste, Select All, Select Screen
  Selection, pair swaps, smart reference-preserving variants, and all six MC
  selector exchanges. Pair actions require exactly two selected rows and every
  saved mutation is one global undo transaction.
- Ported the legacy focused-character Clear, Copy, Paste, Invert, Revert, Flip,
  Rotate, Shift, and Show grid tools into a compact panel to the right of the
  bitmap. Every bitmap mutation is one global undo step; Copy and grid visibility
  remain transient per Character editor.
- Improved the old transform behavior by shifting whole two-bit pixels in MC
  mode and disabling geometrically invalid 90-degree rotation for 8×16 cells.
- Replaced repeated colour controls with a compact four-source chooser. The
  focused bitmap and its swatches share the same colours: global sources follow
  the registers, while CHAR follows a synced screen cell or becomes grey when a
  character is selected directly from the browser. CHAR has no editor-local
  dropdown because its real value belongs to screen colour RAM.
- Positioned the focused character pixel editor above the character-set browser
  so the primary edit surface remains visible first.
- Kept the CHAR-colour swatch as a direct shortcut for selecting CHAR as the
  pixel paint source and folded it into the same rounded source pill used by BG,
  Border, and AUX.
- Added continuous pointer-drag painting to the focused character grid with
  immediate stroke preview and one global undo entry per drag.
- Added secondary-button BG strokes to the focused Character bitmap. Right-drag
  writes the background selector (`0` in Hires and `00` in MC) with immediate
  preview and one global undo entry.
- Added secondary-button erase strokes to Screen Draw mode. Right-drag writes
  the project's background character across the stroke while preserving each
  cell's existing CHAR colour and MC designation, and commits as one global undo
  entry.
- Ported legacy Screen typing for a single-cell Select cursor. Printable keys
  use the default VIC uppercase/graphics screen-code map, set the current CHAR
  colour with MC off, wrap across rows, and commit each character through global
  history. Enter, arrows, Shift+arrows, Backspace, Delete, Select All, and the
  clipboard/history shortcuts are handled on the focused Screen canvas.
- Added an undoable, saved Keyboard character base in Project settings so the
  64-character VIC typing map can target character ranges starting from 0 to
  255, ignoring translated indices beyond 255. Native and legacy files preserve
  it; older files default to 0.
- Added native clipboard events to the Screen canvas: Ctrl/Cmd+V accepts text
  from other applications, preserves line breaks, wraps and clips safely, and
  commits one undoable Hires transaction using the project's keyboard base.
  Native copy/cut also preserves cell attributes for subsequent screen pastes.
- Simplified the Character toolbar to Sync, character index, and a Multicolour
  toggle; removed zoom and redundant Screen/Character panel title rows.
- Collapsed Sync, character index, Multicolour, and the four pixel-source choices
  into one compact horizontally scrolling Character command row.
- Combined the Screen selector, stepper zoom, Grid, Select/Draw, active character,
  Hires/MC, and colour-source controls into one responsive command row.
- Reduced the Screen cell controls to the hardware properties stored per cell:
  character index, CHAR colour, and one MC toggle. The four VIC pixel sources
  remain in the Character bitmap editor, where they apply.
- Made MC and CHAR selection-aware: mixed ranges show an indeterminate MC state
  and a mixed CHAR value; choosing either applies it to every selected cell as
  one undoable batch while preserving the other cell properties. MC is placed
  immediately before CHAR colour.
- Returned Screen Paste to one button and added Fill beside it. A compact
  `Affects: All` dropdown controls which combination of Character, Colour, and
  MC (Multicolor) state Draw, Paste, and Fill write. At least one attribute remains
  enabled; suppressed attributes retain each destination cell's existing value.
- Kept the Screen caption but reduced its dropdown options to screen numbers.
- Made the rendered Screen fill its document pane at 1× while preserving aspect
  ratio; 0.5× and 0.25× steps shrink below fitted width, while higher zoom
  steps expand from the fitted width for scrolling.
- Kept the Screen grid enabled by default and reduced it to a fine neutral-grey
  one-pixel overlay.
- Ported the legacy inclusive Screen rectangle selection: click or drag in any
  direction, highlight the selected cells, report row/column bounds and size,
  and synchronize the anchor cell with Character tools.
- Ported internal rectangular Screen Cut and Copy plus clipped destination
  Paste. The persistent Affects mask supplies all former paste-special
  combinations and also governs Draw and Fill. Cut and paste operations enter
  shared history as one transaction; canvas shortcuts provide Ctrl/Cmd+C, X,
  and V.
- Added Screen selection drag-and-drop: dragging inside the selected rectangle
  moves it, while Ctrl/Cmd or Option/Alt copies it. The complete range is clamped
  on-screen, overlap is snapshot-safe, and each drop is one global undo step.
- Ported continuous Screen drawing: entering Draw removes the transient selection,
  pointer drags interpolate every crossed cell, and each stroke commits as one
  global undo step. Ctrl/Cmd locks the stroke to its initially chosen horizontal
  or vertical axis from the starting cell.
- Added a pixel-art Draw cursor generated from the active character bitmap,
  Hires/MC interpretation, CHAR colour, shared registers, and saved palette. It
  updates immediately when any of those inputs change; Select retains its normal
  cell cursor.
- Split the Screen command surface into two compact rows to keep clipboard and
  cell-attribute controls visible without a long single-row scroll.
- Added a `Graphics` dropdown immediately after Screen CHAR colour. Its legacy
  Layout Rows and Layout Cols operations assign sequential character numbers
  from the displayed active character, wrap at the hardware character count,
  preserve the current Affects choices for colour/MC, and commit as one global
  undo transaction. Running either layout also navigates the primary Character
  editor to the starting character, opens its List view, scrolls the focused row
  into view, and applies the existing Select Screen Selection behavior to the
  newly laid-out range, including its observed Hires/MC preview states.
- Added closable, dockable, and pop-out Bitmap editor tabs bound live to a
  selected Screen range. Each tile continually reads that cell's character,
  CHAR colour, and MC state from shared project state. The editor has its own
  BG/Border/CHAR/AUX pixel-source chooser, separate pixel/character grids,
  continuous left-drag painting, right-drag BG, immediate preview, and one
  global undo transaction per stroke. Reused character references deliberately
  remain linked.
- Ported the legacy Bitmap editor's pixel-range operations behind a compact
  Operations menu: Select All, Clear, Copy/Paste, open-state Revert, Invert,
  horizontal/vertical and pair-preserving MC flips, wrapping shifts in four
  directions, and square-only ±90° rotation. Pixel selection supports reverse
  drags and Ctrl/Cmd square constraint, clipboard shortcuts are local to each
  panel, writes clip safely at the observed surface boundary, and every saved
  operation is one shared global undo transaction.
- Made Bitmap selection visually match its legacy identity with a yellow range
  outline and brighter anchor pixel. The canvas now distinguishes its fine grey
  pixel grid from substantially thicker character-boundary lines; the frequent
  Pixels, Flip, Shift, and Rotate operations all remain visible in the left
  column without an extra dropdown.
- Moved Select and Draw immediately before Cut on the second Screen toolbar row
  and gave them the same individual rounded-button styling as the actions.
- Ported the legacy Screen diagnostic views: Normal output, a solid per-cell
  CHAR colour map, and crossed-box MC-state markers driven by colour RAM.
- Kept the initially clicked cell as the focused character during rectangle
  selection, marked it with a thicker outline, and retained the full Character
  palette for both single- and multi-cell selections.
- Replaced Add Project with a compact Project menu containing New, native Load
  and Save, plus separate legacy text Import and Export commands. New creates
  the standard document as `Untitled`; native Load validates and migrates JSON;
  Save downloads a `.vic20sdd.json` file. Legacy import accepts old `.txt`/`.asm`
  data and legacy export downloads code-friendly `$NN` `.byte` source. Document
  replacement clears shared history and transient pane state in every window,
  and only confirms when changes exist beyond the last save point.
- Made the singleton Project pane the editing surface for project name and
  display palette, removed the meaningless Panel instance field, and reduced
  the top ruler to real VIC registers plus a small read-only palette label.
- Recorded the single-Screen and global-register-ruler decision.
- Ported the legacy tile map and tile editor as Stage 6: a focused-tile
  character grid with batched paint strokes, a tile palette with memoized
  thumbnails, add/remove tile with correct map remapping, map selection,
  fill, copy/paste, geometry resizing, and a pixel-budget-bounded viewport
  with scroll controls for large maps.
- Kept Tile Map and Tile Editor panels hidden in the default workspace; both
  remain available as closeable panels from the workspace Add controls.
- Added a hires/multicolour preview-mode policy to tile rendering. The ported
  model stores no per-tile-character multicolour flag (the original's ambient
  character attributes were dropped), so the preview mode is a user-chosen
  global policy rather than data-derived.
- Documented the "Edit as Bitmap" exclusion: the live Bitmap editor is bound
  to a screen range, not tile character data, so opening a focused tile there
  would require a new tile-scoped binding and is deferred.
- Imported and exported legacy tile data and tile layout sections, replacing
  the former deferred-import warnings.

## Verification

At this milestone:

```text
npm.cmd run typecheck  passes
npm.cmd test           247 tests pass
npm.cmd run build      passes
npm audit              0 vulnerabilities reported during install
```

## Next stage gate

Stage 2 will next add automated multi-window interaction coverage. Stage 3 now
has initial character and screen editing slices; remaining selection operations
and render profiling remain next.

## Verification note

The local Vite server returned HTTP 200 for both the main page and
`popout.html`. Interactive in-app browser testing could not run because no
browser backend was available in the current tool session. The next available
browser pass must also visually confirm the starter text and ROM palette, then
cover resizing the document/tool split, selecting a character in the Character
tool, drawing it in the Screen document, undoing from another pane, and placing
Screen and Character windows on separate monitors by dragging a tab beyond its
current browser edge. It must also cut a Screen selection in an independently
loaded same-origin app window and confirm the other window redraws and can undo it.
