# Command history

Status: implemented foundation

## Rule

Every meaningful saved-project mutation is a serializable `ProjectCommand`.
There is no alternate mutation API for components.

The implemented command family currently covers:

- Rename project.
- Select the project display palette.
- Set a global VIC colour register.
- Set a screen cell's character, foreground colour, and/or MC flag.
- Paint a hires or multicolour character pixel.
- Replace a complete character bitmap for clear, paste, invert, revert, flip,
  rotate, and shift operations.
- Remap character references across every screen from one immutable mapping
  snapshot, including reciprocal swaps without cascading replacements.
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

The Screen clipboard stores a normalized rectangular snapshot outside project
state. Cut clears character, CHAR colour, and MC together in one batch. Paste
emits only the Character, Colour, and MC (Multicolor) state properties enabled by the
Screen pane's transient Affects mask. Fill applies that same mask to active tool
values, and Draw snapshots it at stroke start. Every destination property that
is suppressed remains untouched, while the generated commands are grouped into
one history entry. Right-button erase is an explicit character-32 operation and
bypasses the mask without changing colour RAM.
Destination rectangles are clipped safely at the logical screen boundary.
Dragging a selected range snapshots the same three fields before creating its
batch. Move clears the source then writes that snapshot; modifier-copy only
writes the snapshot. This ordering keeps overlapping drops deterministic and
undoable as one transaction.

The Character pixel grid collects distinct cells while a pointer is held,
previews the pending source locally, and commits the collected paint commands as
one batch when the pointer is released. Keyboard activation remains a one-pixel
command. Whole-character operations calculate replacement bytes and commit them
through one validated command, so each operation is one undo step.

The Screen canvas follows the same transaction rule. It collects distinct cells,
interpolates gaps between pointer events, previews only the active values enabled
by Affects, then commits one batch on release. Ctrl/Cmd fixes the stroke to the
horizontal or vertical axis established by its first movement.

Bulk Character Rows operations build one batch from the selected slots. Smart
Paste relocates references from copied source slots to their consecutive paste
targets. Smart Pair Swap exchanges both bitmap slots and screen references,
preserving rendered output; plain Swap Pair exchanges only the bitmap slots.
MC selector swaps rewrite the selected raw character bytes without inventing
non-hardware attributes.

Subscribers are notified after execute, undo, and redo. The shared state adapter
exposes this single history throughout the workspace; its current mutation
surface is the compact Undo/Redo group in the main top toolbar.

For independently loaded same-origin browser windows, that same adapter is a
client of a module SharedWorker. The worker is the sole history owner: clients
send typed execute/undo/redo requests and receive authoritative snapshots. This
avoids the competing undo stacks and eventual ordering problems of peer-to-peer
`BroadcastChannel` replication.

New and successfully loaded projects use a session reset rather than an
undoable `project/replace` command. The authority validates and freezes the new
document, clears both history stacks, increments a document epoch, and broadcasts
the clean snapshot. Panels use that epoch to discard selections, clipboards,
and other document-specific transient state.

History state identifiers also track the last explicit Save point. New and Load
therefore need confirmation only when edits would be lost; undoing or redoing
back to the saved identifier restores the clean state without comparing large
project snapshots.

## Deliberate exclusions

Zoom, hover, window placement, temporary selection, Character-browser Hires/MC
preview choices, and merely choosing a tool do not alter the saved project and
therefore do not enter document history. The document changes made with a tool
always do.
