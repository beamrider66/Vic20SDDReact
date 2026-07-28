# Migration status

Last updated: 28 July 2026

## Current milestone

Stage 0 is complete enough to support implementation. The first Stage 1 domain
foundation is implemented and verified.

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
- Made tile and ambient-character sections explicit deferred-import warnings.
- Recorded the command-gated state architecture decision.

## Verification

At this milestone:

```text
npm.cmd run typecheck  passes
npm.cmd test           14 tests pass
npm.cmd run build      passes
npm audit              0 vulnerabilities reported during install
```

## Remaining in Stage 1

- Expand legacy fixtures to cover all retained real-world radix, screen, and
  multi-screen variations.
- Implement the compatible legacy exporter and round-trip tests.
- Define the native JSON project schema and migrations.
- Add IndexedDB autosave and recovery.
- Add the application-store adapter that publishes one history snapshot to
  React.
- Add bounded-history policy and memory-budget tests.

## Next stage gate

Stage 2 begins after the remaining persistence and format work is verified. It
will integrate FlexLayout, multiple panel instances, shared colour controls,
popout windows, and multi-window end-to-end tests.

