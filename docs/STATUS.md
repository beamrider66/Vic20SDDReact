# Migration status

Last updated: 28 July 2026

## Current milestone

Stage 0 and Stage 1 are complete. The next implementation milestone is the
Stage 2 multi-window shell. An early domain-model amendment now supports larger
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

## Verification

At this milestone:

```text
npm.cmd run typecheck  passes
npm.cmd test           36 tests pass
npm.cmd run build      passes
npm audit              0 vulnerabilities reported during install
```

## Next stage gate

Stage 2 will integrate FlexLayout, multiple panel instances, shared colour
controls, popout windows, persistent layouts, and multi-window end-to-end tests.

## Verification note

The local Vite server returned HTTP 200 during this milestone. Interactive
in-app browser testing could not run because no browser backend was available in
the current tool session; the first Stage 2 browser pass must include the
register control and undo/redo smoke test.
