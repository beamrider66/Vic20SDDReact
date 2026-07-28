# Migration status

Last updated: 28 July 2026

## Current milestone

Stage 0 and Stage 1 are complete. Stage 2 is in progress: its initial
multi-window shell is implemented, while end-to-end popup testing and future
editor-panel integration remain open. The domain model also supports larger
logical screens and an explicit hardware-profile boundary.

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
- Added semantic legacy import/export round-trip coverage.
- Implemented the versioned native JSON project schema and migration boundary.
- Implemented IndexedDB and in-memory project repositories.
- Implemented debounced autosave, recovery, flush, disposal, and error handling.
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
- Integrated FlexLayout with dockable, draggable, and external-window panels.
- Kept one shared project session and global history above every panel instance.
- Added multiple Project and VIC register panel instances through a typed
  registry.
- Made undo and redo available from both panel types, including popouts.
- Versioned and persisted layout independently from native project data.
- Added a same-origin popout host and a recoverable default-layout reset.
- Recorded the portal-based multi-window architecture decision.
- Added the first character editor panel with per-instance character selection,
  hires/MC interpretation, paint source, preview CHAR colour, and zoom.
- Kept character bitmap painting and shared register changes in global undo/redo.
- Ported the legacy PAL and NTSC display palettes into the VIC-20 profile.
- Documented why small character grids use semantic DOM controls while large
  screen and bitmap surfaces will use incremental Canvas 2D.
- Enforced the VIC register panel as a non-closeable singleton while retaining
  docking and external-window popout.
- Recorded that final work-focused editors embed compact views of the singleton
  registers; the standalone register panel is a temporary reference tool.

## Verification

At this milestone:

```text
npm.cmd run typecheck  passes
npm.cmd test           39 tests pass
npm.cmd run build      passes
npm audit              0 vulnerabilities reported during install
```

## Next stage gate

Stage 2 will next add automated multi-window interaction coverage. The first
Stage 3 character-editing slice is underway; screen editing remains next.

## Verification note

The local Vite server returned HTTP 200 for both the main page and
`popout.html`. Interactive in-app browser testing could not run because no
browser backend was available in the current tool session. The next available
browser pass must cover adding a second register panel, changing AUX in one
panel, undoing in another, popping a tab out, and resetting the layout.
