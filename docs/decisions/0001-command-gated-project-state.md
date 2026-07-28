# 0001: Command-gated project state

## Status

Accepted

## Context

The legacy editor mutates globals from many event handlers. Its manual undo
objects cover only operations whose handlers explicitly participate, making
pervasive undo difficult to guarantee. Multiple editor windows also require a
single unambiguous ordering of mutations.

## Decision

Expose frozen project snapshots and require every saved mutation to be a typed,
serializable project command. Apply commands through one `ProjectHistory` that
records forward and inverse Immer patches. Validate the complete hardware model
before publishing a new snapshot.

## Consequences

- Undo and redo are chronological and shared across every panel.
- New features must define commands before adding editing UI.
- Compound operations can be atomic batch transactions.
- Invalid hardware states are rejected at the mutation boundary.
- View-only state needs a separate panel/workspace store.

## Alternatives considered

- Component-local undo stacks would conflict across windows.
- Full project snapshots are simple but consume unnecessary memory for small
  edits.
- Hand-written inverse action functions repeat the legacy coverage problem and
  are not safely serializable.

