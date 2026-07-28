# Vic20SDD React migration plan

## 1. Purpose

Port the legacy Vic20SDD application to a local React application while making
the code easier to understand, test, extend, and profile.

The migration is incremental. Each stage must produce a testable result and
meet its acceptance criteria before the next major feature area is ported.

## 2. Primary outcomes

The completed application must:

1. Allow docked or popped-out editor panels across different monitors, with one
   authoritative Screen document and multiple independent tool views where
   they improve the workflow.
2. Give all panels immediate access to one shared project state.
3. Provide pervasive, chronological undo/redo for every meaningful project
   mutation, regardless of which panel initiated it.
4. Model actual VIC-20 display hardware and prevent invalid project data from
   being created or exported.
5. Preserve supported legacy project import and export behaviour.
6. Make character, screen, and bitmap editing responsive without introducing
   WebAssembly or WebGL unless profiling demonstrates a need.
7. Defer tile and tile-map editing until the core editor is stable.

## 3. Proposed technology

- React and TypeScript for editor panels and user-interface composition.
- Vite for the local development server and production build.
- Redux Toolkit for shared state, typed commands, selectors, and development
  diagnostics.
- FlexLayout for React-native docking and multi-monitor popout panels.
- Canvas 2D for native-resolution VIC graphics and editing surfaces.
- IndexedDB for versioned autosave and crash recovery.
- Zod, or an equivalent schema validator, at import and persistence boundaries.
- Vitest for domain and reducer tests.
- React Testing Library for component interaction tests.
- Playwright for multi-window and end-to-end tests.

Exact dependency versions will be pinned to current stable releases when the
application is scaffolded.

## 4. Architectural boundaries

The application will be separated into these layers:

```text
React panels and controls
        |
Typed project commands
        |
Authoritative project store and undo history
        |
Pure VIC domain model and hardware validation
        |
Import/export, persistence, and render adapters
```

The VIC domain layer must not depend on React, Canvas, browser documents, or a
specific layout library. This keeps hardware rules and file conversion logic
unit-testable and reusable.

### 4.1 Shared project state

The shared state will contain saved, hardware-relevant data:

- VIC display registers.
- Character bitmap data.
- Screen character RAM and colour RAM.
- Screens and active hardware configuration.
- Bitmap conversion results committed to the project.
- Project metadata and format version.
- Later, tile sets and tile maps.

Every window observes this same state. Panels do not communicate with each
other directly and do not maintain private copies of project data.

### 4.2 Panel-local state

Each panel instance owns transient view state such as:

- Zoom and scroll position.
- Hover position.
- Temporary drag selection.
- Grid and overlay visibility.
- Panel focus and window placement.

Panel-local state is keyed by a stable panel instance identifier, allowing two
character editors to show different views of the same project. The Screen
document is deliberately a singleton.

Tool and paint selections that should follow the user between editors may be
shared as workspace state, but remain distinct from saved VIC project data.

## 5. VIC colour and display model

The editor must distinguish between changing a hardware colour value and
choosing which colour source a pixel references.

### 5.1 Global VIC colour registers

- Background colour: `0..15`.
- Auxiliary colour: `0..15`.
- Border colour: `0..7`.

Changing one of these registers updates every open preview and every pixel that
references that register. They are editable only from the compact global ruler
beside the workspace panel actions. Work panes display their current swatches
without duplicating the mutation controls.

### 5.2 Per-cell colour RAM

Character colour is not a global register. Every screen colour cell stores:

```text
bits 0..2  character foreground colour (0..7)
bit 3      multicolour mode flag
```

Setting the active character colour while painting a screen therefore changes
the affected colour-RAM cell. It does not recolour all cells globally.

Character colour shown in a standalone character editor is a preview or paint
default; it is not embedded in the character bitmap.

### 5.3 Pixel colour-source selection

In multicolour mode, each double-width pixel stores a two-bit selector:

| Bits | VIC colour source |
| --- | --- |
| `00` | Background |
| `01` | Border |
| `10` | Character colour from the current colour-RAM cell |
| `11` | Auxiliary |

In hires mode, a bit selects only Background or the current cell's Character
colour.

The character and bitmap editors will expose BG, Border, CHAR, and AUX as paint
sources. Selecting a paint source does not rewrite global register values or
existing pixels.

### 5.4 Hardware validity

Hardware constraints are domain invariants, not optional UI validation.

- Commands containing out-of-range register or cell values are rejected.
- Hires drawing cannot create multicolour pixel selectors.
- Multicolour pixels are edited at their real double-width resolution.
- Character data, colour RAM, memory placement, and export configuration must
  be valid for the selected hardware profile. Logical screen geometry may
  exceed the default visible viewport; adapters must explicitly select what is
  displayed or exported.
- Imported data is validated before it can replace the active project.
- Export performs a final hardware-validity check and must not silently emit an
  impossible VIC configuration.

Advanced raster-time register changes are outside the initial safe target
profile. They can be introduced later as an explicit expert-mode feature rather
than being accidentally implied by unconstrained editor state.

## 6. Pervasive undo and redo

All saved project mutations must enter the store as typed commands and produce
reversible history. A component must not mutate project state through another
path.

Undoable operations include:

- Character and bitmap pixel drawing.
- Screen character and colour-cell changes.
- Background, border, and auxiliary register changes.
- Per-cell character colour and multicolour-mode changes.
- Clear, fill, paste, import, invert, flip, rotate, shift, and swap operations.
- Character reordering, consolidation, and deduplication.
- Screen creation, deletion, resizing, and hardware-setting changes.
- Later, every tile and tile-map mutation.

Related low-level changes are grouped into one user transaction:

- One pointer stroke is one history entry.
- A fill or paste is one history entry.
- An image conversion committed to the project is one history entry.
- A command that changes bitmap data and colour cells undoes both together.

The undo history is global and chronological across all windows. Undo invoked
from any panel reverses the latest project transaction and updates all panels.
Creating a new mutation after undo clears the redo branch.

Transient navigation actions such as hover, zoom, scrolling, window placement,
and merely choosing a tool are excluded because they do not change the saved
project. The changes made with those tools are always included.

## 7. Rendering approach

Canvas 2D remains the default renderer. The legacy slowdown is expected to come
primarily from DOM access, global event cascades, repeated drawing work, and
overly broad redraws rather than the VIC-sized pixel buffers themselves.

The new renderer will:

- Draw at native logical resolution and scale with pixelated CSS rendering.
- Cache glyph images by bitmap, colour, height, and display mode.
- Repaint only dirty characters, cells, or regions.
- Coalesce changes into `requestAnimationFrame` callbacks.
- Separate stable artwork from cursor, selection, and grid overlays.
- Avoid DOM reads and React state changes inside pixel loops.
- Reuse canvas contexts and use opaque contexts where appropriate.
- Use `ResizeObserver` for panel sizing.

OffscreenCanvas, workers, WebGL, or WebAssembly will be introduced only when a
repeatable profile proves that the simpler renderer cannot meet its performance
budget.

## 8. Migration stages

### Stage 0: behavioural baseline

Tasks:

- Catalogue legacy controls, workflows, data structures, and known defects.
- Copy representative legacy examples and exports into read-only test fixtures.
- Record import/export expectations and reference screenshots.
- Establish render and pointer-interaction benchmarks.
- Decide which legacy quirks are compatibility requirements and which are bugs.

Exit criteria:

- A reviewed feature matrix exists.
- Core legacy fixtures can be parsed by automated characterization tests.
- The intended first vertical slice is unambiguous.

### Stage 1: typed VIC domain foundation

Tasks:

- Scaffold React, TypeScript, and Vite.
- Configure strict type checking, formatting, linting, and tests.
- Define a versioned `ProjectState` and VIC target profile.
- Implement character, screen, colour-register, and colour-RAM domain types.
- Implement hardware invariants and validation results.
- Implement typed project commands and pervasive transaction history.
- Port legacy import/export parsing behind compatibility tests.
- Add versioned IndexedDB persistence and autosave.

Exit criteria:

- Domain logic runs without React or Canvas.
- Invalid VIC colour/register combinations cannot enter state.
- Every domain mutation used by the first vertical slice has an undo/redo test.
- Representative legacy projects round-trip without semantic data loss.

### Stage 2: shared multi-window shell

Tasks:

- Integrate FlexLayout with instance-safe React panels.
- Enable popout panels and multiple instances for tool types that benefit from
  independent views; keep the Screen document singular.
- Add one global colour-register ruler and read-only colour references in work
  panes.
- Keep panel-local state independent while sharing project state.
- Persist layout independently from project data.
- Add multi-window end-to-end tests.

Exit criteria:

- Editors can be placed on different monitors.
- A global colour-register change in one window is visible in all windows.
- A project edit in one window renders in other windows by the next frame.
- Undo and redo work from any window and update every window.
- Two instances of an editor can retain different zoom and view state.

### Stage 3: character and screen vertical slice

Tasks:

- Port character selection and editing.
- Port screen display and screen painting.
- Implement hires and multicolour pixel-source tools.
- Implement per-cell character colour and MC mode.
- Port selection, copy, paste, fill, keyboard entry, and bulk operations.
- Implement cached and incremental Canvas rendering.
- Add visual regression and interaction tests.

Exit criteria:

- A useful VIC-valid screen can be created from a new project.
- Existing example screens display equivalently.
- All project edits in the slice are undoable.
- Normal pointer input paints within one display frame.
- No single-cell edit causes unrelated panels to rerender wholesale.

### Stage 4: bitmap editor and conversion

Tasks:

- Port bitmap selection and editing operations.
- Reuse the shared VIC colour controls and pixel-source tools.
- Port image loading, palette mapping, quantisation, and dithering.
- Make conversion preview non-destructive until committed.
- Commit converted pixels and colour-cell changes as one undo transaction.

Exit criteria:

- Bitmap editing cannot create hardware-invalid pixel or colour combinations.
- Import preview is responsive and cancellation leaves project state unchanged.
- Commit, undo, and redo reproduce the exact bitmap and colour-cell state.

### Stage 5: file and export completeness

Tasks:

- Complete legacy import/export compatibility.
- Keep MiniPaint import/export explicitly out of scope.
- Add file open/save and recovery user interfaces.
- Validate exported memory, registers, character data, screen RAM, and colour RAM.
- Test all retained legacy examples.

Exit criteria:

- Supported legacy inputs load with equivalent semantics.
- Exported results pass hardware validation.
- Autosave recovery is tested across application restarts.

### Stage 6: tiles and tile maps

This stage is deliberately deferred.

Tasks:

- Port the tile model using the established command and validation system.
- Port tile editor, tile palette, and tile-map panels.
- Add incremental dependency tracking from characters to affected tiles/maps.
- Make every tile and map mutation participate in global undo/redo.

Exit criteria:

- Tile features do not bypass hardware validation or history.
- Changes propagate correctly between multiple tile, character, and map windows.

### Stage 7: release hardening

Tasks:

- Profile realistic and stress-test projects.
- Address accessibility and keyboard navigation.
- Test persistence failures and corrupted input.
- Produce a production build and local run instructions.
- Evaluate optional PWA packaging or a Tauri desktop wrapper separately.

Exit criteria:

- Automated unit, integration, visual, and multi-window tests pass.
- No known workflow can silently create or export an invalid target project.
- Performance budgets hold for representative projects.

## 9. Initial performance budgets

- Pointer input to visible paint result: within one display frame under normal
  project sizes.
- Shared changes visible in every open panel by the next render frame.
- A one-cell edit must not repaint the full application.
- Autosave and import parsing must not block continuous pointer interaction.
- Opening additional views must not create additional authoritative project
  stores.

These budgets will be refined using Stage 0 measurements rather than treated as
unmeasured assumptions.

## 10. Migration rules

- Do not modify the legacy source while porting unless a separate legacy fix is
  explicitly requested.
- Port behaviour into typed domain modules before recreating its UI handlers.
- Do not copy global variables or jQuery document events into the new design.
- Do not allow components to mutate project arrays directly.
- Add compatibility tests before replacing legacy parsing or export behaviour.
- Add an undo/redo test for every new project command.
- Add a hardware-validity test for every command that affects VIC output.
- Record significant architectural decisions under `docs/decisions/`.
