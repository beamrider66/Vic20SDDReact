# 0006: Single Screen document and global register ruler

## Status

Accepted

## Context

Multiple Screen windows add ambiguity without providing a useful independent
view: screen cell selection is the workspace's authoritative paint context.
Repeated Background, Border, and Auxiliary dropdowns also consume work-pane
space and make singleton hardware values look pane-local.

Character tools are different. Multiple views are useful when comparing or
editing separate characters, but sometimes the tool must follow the cell picked
in the Screen document.

## Decision

Keep exactly one non-closeable, pop-out-capable Screen document. Keep the first
Character tool non-closeable and make it the sole view that can enable Sync to
screen. Allow additional closable Character tools as independent views, without
showing a Sync control that cannot usefully own Screen focus.

Expose Background, Border, and Auxiliary mutation only in one compact global
ruler on the workspace action row. Editors may display these values as swatches
and select them as pixel sources, but do not contain controls that mutate them.
CHAR colour remains selectable in work panes because it belongs to colour RAM,
not the global register block.

## Consequences

- Screen selection has one unambiguous source of truth.
- Screen synchronization has one clear owner while extra Character tools remain
  useful as independent views.
- Global register changes remain pervasive and undoable without repeated UI.
- Popping the Screen out does not duplicate it; the register ruler remains in
  the main workspace toolbar.
- Saved layout schema 5 rejects older layouts, duplicate Screen tabs, a
  closeable primary Character tab, and non-closeable secondary Character tabs.

## Alternatives

Multiple synchronized Screen views were rejected because they complicate
selection ownership without supporting the intended workflow. A standalone
singleton register panel was rejected because it consumed dock space and still
separated frequently used global values from the main command row.
