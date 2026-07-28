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

Keep exactly one non-closeable, pop-out-capable Screen document. Allow multiple
Character tools, each with a Sync to screen toggle and independent selection
when sync is disabled.

Expose Background, Border, and Auxiliary mutation only in one compact global
ruler on the workspace action row. Editors may display these values as swatches
and select them as pixel sources, but do not contain controls that mutate them.
CHAR colour remains selectable in work panes because it belongs to colour RAM,
not the global register block.

## Consequences

- Screen selection has one unambiguous source of truth.
- Character tools can either follow the Screen or act as independent views.
- Global register changes remain pervasive and undoable without repeated UI.
- Popping the Screen out does not duplicate it; the register ruler remains in
  the main workspace toolbar.
- Saved layout schema 4 rejects older layouts and duplicate Screen tabs.

## Alternatives

Multiple synchronized Screen views were rejected because they complicate
selection ownership without supporting the intended workflow. A standalone
singleton register panel was rejected because it consumed dock space and still
separated frequently used global values from the main command row.
