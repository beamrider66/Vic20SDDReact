# Command history

Status: implemented foundation

## Rule

Every meaningful saved-project mutation is a serializable `ProjectCommand`.
There is no alternate mutation API for components.

The implemented command family currently covers:

- Rename project.
- Set a global VIC colour register.
- Set a screen cell's character, foreground colour, and/or MC flag.
- Paint a hires or multicolour character pixel.
- Resize every project screen while preserving the top-left intersection.
- Switch between 8- and 16-row characters.
- Add and remove screens.
- Replace an entire project after import.
- Group multiple commands into one batch transaction.

## Patch history

`ProjectHistory.execute(label, command)` uses Immer to produce:

- The next frozen project snapshot.
- Forward patches for redo.
- Inverse patches for undo.

The complete next snapshot is hardware-validated before it is published. An
invalid command throws and creates no history entry. A no-op creates no history
entry. A successful new command clears the redo branch.

History is bounded by both entry count and an estimated patch-memory budget.
The defaults retain up to 500 entries and approximately 8 MiB of forward and
inverse patch data. The latest meaningful transaction is retained even if it
alone exceeds the configured estimate.

A batch command is applied to one draft and produces one patch pair, so fills,
pastes, conversions, and strokes can each become a single user-visible undo
step even if they touch many arrays and registers.

The Character pixel grid collects distinct cells while a pointer is held,
previews the pending source locally, and commits the collected paint commands as
one batch when the pointer is released. Keyboard activation remains a one-pixel
command. Screen pointer-stroke batching remains a later interaction slice.

Subscribers are notified after execute, undo, and redo. The Stage 2 state
adapter will expose this single history to all docked and popped-out panels.

## Deliberate exclusions

Zoom, hover, window placement, temporary selection, and merely choosing a tool
do not alter the saved project and therefore do not enter document history.
The document changes made with a tool always do.
