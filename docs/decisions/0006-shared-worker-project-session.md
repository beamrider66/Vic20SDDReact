# 0006: SharedWorker project session for independent windows

## Status

Accepted

## Context

FlexLayout portal popouts share one React tree, but users also expect a browser
tab moved into another window—or a separately opened same-origin app—to show
the same project immediately. Constructing a `ProjectSession` in every page
produces independent documents and undo histories.

Peer-to-peer snapshot or command replication over `BroadcastChannel` cannot
guarantee one operation order or one undo owner when two windows edit at nearly
the same time.

## Decision

The default browser `ProjectSessionProvider` connects to a module SharedWorker.
The worker owns one `ProjectSession` and `ProjectHistory`. App windows send typed
execute, undo, and redo requests; the worker hardware-validates them and
broadcasts the resulting immutable snapshot and history status.

Explicit sessions and `initialProject` providers continue to create local
sessions for tests, imports, and isolated embedding. Browsers without available
SharedWorker construction fall back to a local session.

## Consequences

- Independently loaded same-origin windows observe command results immediately.
- Cut/paste, character edits, registers, project replacement, undo, and redo all
  use one chronological history.
- Concurrent requests are serialized by the worker event loop.
- Transient selections, zoom, local clipboards, and layouts stay window-local.
- FlexLayout portal popouts remain efficient and do not open another worker
  connection because they are part of their opener's existing React tree.
- Different origins, browser profiles, or browser products do not share a
  SharedWorker and therefore do not share a live project session.
