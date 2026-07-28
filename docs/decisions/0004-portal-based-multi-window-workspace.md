# 0004: Portal-based multi-window workspace

## Status

Accepted; extended by decision 0006 for independently loaded app windows

## Context

The editor must allow multiple instances of a panel on different monitors while
all instances edit one project and one undo history. Running a separate React
application and store in every browser window would require synchronization,
conflict handling, and cross-window history ownership.

## Decision

Use FlexLayout for docking and portal-based browser-window popouts. Keep the
single `ProjectSessionProvider` above the layout. Identify every panel instance
with a stable tab id and create panels through a typed registry.

Persist the versioned layout model in local storage independently from native
project persistence. Panel placement is workspace state, not hardware document
state, so it does not participate in project undo/redo.

## Consequences

- Docked and external panels synchronously observe one project snapshot.
- Undo from any panel operates on the same chronological history.
- Panel-local React state survives a move between the main and popout windows.
- Releasing a tab drag outside its current browser creates a positioned
  FlexLayout window sublayout and moves the same tab into it; docking drops keep
  FlexLayout's normal behavior.
- Code that touches browser globals must use the panel element's owning document
  so it also works inside a popout.
- A FlexLayout portal popout must remain connected to its opener because the
  opener owns that portal's React runtime. Independently loaded windows instead
  use the SharedWorker authority from decision 0006.
- Browser popup and multi-monitor permissions affect automatic window placement.

## Alternatives

Peer-to-peer applications connected through `BroadcastChannel` remain rejected
because they introduce eventual synchronization and competing history owners.
Decision 0006 adds independent applications using a single SharedWorker history
authority instead. A desktop wrapper remains a possible later packaging decision
but is not required for the browser-first migration.
