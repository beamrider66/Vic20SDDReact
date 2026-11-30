# Vic 20 Screen Designer help

## Getting started

1. Open **Project → New…** to start a clean project. New projects contain the
   VIC-20 character ROM, five screens, and a short READY message on Screen 1.
2. Set the shared **Background**, **Border**, and **Auxiliary** colours in the
   ruler at the top. These are real VIC register values and affect every view.
3. In the **Screen editor**, choose **Select** and click a cell. Type text, or
   choose a character in the Character editor and switch the Screen editor to
   **Draw** to paint it.
4. Use the primary **Character editor** to change the focused character bitmap.
   Leave **Sync to screen** enabled when you want it to follow the Screen
   editor's focused cell.
5. Use **Undo** and **Redo** in the top toolbar whenever needed. All saved
   editing operations share one chronological history.
6. Give the project a name in the **Project** pane, then use
   **Project → Save** to download a complete native project file.

Tip: hover over controls for concise tooltips. The rest of this guide explains
the complete workflow.

## The VIC-20 model

The editor keeps saved data within the capabilities of real VIC-20 display
hardware.

- A project contains 256 character bitmap slots and up to five screens.
- A screen cell stores a character number, a CHAR colour, and an MC state.
- Background, Border, and Auxiliary colours are shared hardware registers.
- Character bitmap bytes do not store a CHAR colour or an MC state. Those
  values belong to screen colour RAM, so two cells using the same character can
  display it differently.
- Editing a character changes every screen cell that references that character.
- The selected display palette changes only the on-screen preview. It does not
  change VIC register values or exported bitmap data.
- The project's background character defaults to VIC space, character 32. It
  is used by new screen cells, expanded screen areas, Clear, Cut, Backspace,
  and right-button erase where applicable.

### Hires and multicolour pixels

In Hires mode, each character row contains eight one-bit pixels. A pixel selects
either Background or CHAR.

In VIC multicolour mode, adjacent bit pairs form four wider pixels. Each pair
selects Background, Border, CHAR, or Auxiliary. The editor uses the hardware
selector meanings and prevents sources that are invalid in Hires mode.

## Workspace and multiple monitors

The workspace behaves like a dockable desktop IDE.

- Drag a tab within the workspace to dock it elsewhere.
- Resize Screen, Character, Bitmap, and Project areas independently.
- Drag a tab outside its browser window to open it as a popout. A Screen editor
  and Character editor can therefore be placed on different monitors.
- The Project and Screen editors are singletons. Additional Character and
  Bitmap editors may be opened when independent views are useful.
- All windows edit the same project and share undo/redo. A change made in one
  same-origin window is reflected in the others.
- Use **Add Character editor** to open another independent Character view.
- Use **Reset layout** to restore the default panel arrangement. This does not
  alter project data.

If a browser blocks a popout, allow popups for the local editor address and try
again.

## Top toolbar

### Project menu

- **New…** creates a clean Untitled project. Confirmation appears only when the
  current project contains unsaved changes.
- **Load…** opens a native `.vic20sdd.json` project.
- **Save** downloads the complete native project. If the project is still
  Untitled, the editor asks for a name first.
- **Import legacy…** reads an assembler-like `.txt` or `.asm` file produced by
  the legacy editor.
- **Export legacy…** downloads compact `$NN` `.byte` data suitable for source
  code and compatible with the legacy format.

An asterisk beside **Project** means the document differs from its last saved
state.

### Global colours

Background, Border, and Auxiliary are singleton VIC registers. Change them only
in the top ruler. Every Screen, Character, and Bitmap view updates immediately.
The small palette name under **Global colours** is read-only; change the palette
in the Project pane.

### Undo and redo

Undo and Redo apply to the complete shared project, not an individual pane.
Their tooltips show the next transaction that will be undone or redone.

## Project pane

- **Project name** is editable and becomes the suggested save filename.
- **Target** reports the current hardware and video standard.
- **Logical screen** reports the shared dimensions used by all five screens.
- **Character size** shows and switches between 8 × 8 and 8 × 16 characters.
  Expanding adds eight blank rows; shrinking discards the bottom eight rows
  after confirmation. The change can be undone.
- **Display palette** selects a saved preview palette.
- **Background character** selects the character number used when screen cells
  are cleared or newly created. Changing it does not rewrite existing cells.
- **Keyboard character base** selects the first slot of the 64-character
  uppercase/graphics typing map. For example, base 64 maps `@` to character 64,
  `A` to 65, and `?` to 127. The VIC-20 range is 0 through 255; any key whose
  translated character would exceed 255 is ignored.
- **Logical screen size** resizes all screens together. Existing top-left cells
  are retained. New cells use the background character and the hardware's
  initial foreground colour.

Logical screens may be larger than the VIC-20's usual 22 × 23 display. This is
useful for scrollable data and oversized compositions.

## Screen editor

The Screen editor displays character RAM and colour RAM together.

### View, screen, zoom, and grid

- **View → Normal** shows the hardware-style result.
- **View → Colour map** shows each cell as its CHAR colour.
- **View → MC state** marks cells whose multicolour bit is set.
- **Screen** chooses one of the project's five numbered screens.
- **−** and **+** step through 0.25×, 0.5×, 1×, and larger zoom levels.
- **1×** restores the fitted native scale.
- **Grid** shows or hides the fine character-cell grid.

The coloured area surrounding the screen uses the current Border register.

### Select mode

Click or drag to select an inclusive cell rectangle. The thicker cell is the
anchor and supplies the focus character to a synced Character editor.

- Drag an existing selection to move it.
- Hold Ctrl/Cmd or Option/Alt while dragging to copy it instead.
- **Cut** copies the selection and clears its cells.
- **Copy** stores characters, CHAR colours, and MC states in the Screen
  clipboard, and supplies the selection to the system clipboard when the
  browser permits it. Ctrl/Cmd+C uses the browser's native copy event.
- The **Paste** toolbar button pastes the locally copied cells at the
  selection's top-left cell and clips safely at the logical screen edge.
- **Ctrl/Cmd+V** on the Screen canvas pastes copied screen cells with their
  attributes, or plain text copied from another application.
- **Fill** writes the active character, CHAR colour, and MC state according to
  the Affects menu.
- **Clear** writes the project's background character while preserving each
  cell's CHAR colour and MC state.
- Press **Delete** to invoke Clear.

The selection readout reports the inclusive row and column bounds, size, and
focused character number.

### Typing

Select one cell and type directly into the Screen canvas. Typing follows the
legacy VIC uppercase/graphics key map, offset by the project's Keyboard
character base:

- A–Z and a–z select VIC screen codes 1–26.
- `@`, `[`, `£`, and `]` select screen codes 0 and 27–29.
- Space, digits, and supported punctuation use screen codes 32–63.
- Each typed character uses the current CHAR colour and switches that cell to
  Hires state.
- The cursor advances and wraps to the next row.
- **Enter** moves to column 0 of the next row.
- **Arrow keys** move the single-cell cursor.
- **Shift+Arrow** extends the selection from its anchor.
- **Backspace** clears the preceding cell with the project background character
  and moves the cursor there.

Typing and Backspace each create global undo entries.

To paste text from another application, copy it, select the destination cell
in the Screen canvas, and press **Ctrl/Cmd+V**. Text uses the same keyboard
character base and CHAR colour as typing, with Hires state. Pasting starts at
the selection's top-left cell. Newlines and wrapped lines return to that
starting column; tabs become four spaces. Unsupported characters are ignored,
and text stops at the bottom of the screen. The entire paste is one undo step.
Text paste works on the QNAP HTTP site without clipboard-read permission.

### Draw mode

Switching to Draw removes the current selection. The left button paints a
continuous stroke with the active attributes enabled by **Affects**. The right
button erases with the project background character while preserving CHAR
colour and MC state.

Hold Ctrl/Cmd during a stroke to constrain it to the first horizontal or
vertical direction. A complete drag is committed as one undoable transaction.
The pointer preview follows the active character, colours, MC state, and palette.

### Affects

The **Affects** menu controls which destination properties are changed by Draw,
Paste, and Fill:

- **Character** changes the character number.
- **Colour** changes the cell's CHAR colour.
- **MC (Multicolor) state** changes the colour-RAM MC designation.

At least one property must remain enabled. Suppressed properties retain their
existing values. Clear and right-button erase deliberately change only the
character number.

### Cell colour and MC state

The compact **MC** checkbox and **CHAR** colour selector operate on the active
selection. Mixed selections use a tri-state display. Choosing a value applies
it to the whole selected range as one undoable transaction.

### Graphics menu

The Graphics menu applies operations to the selected screen rectangle:

- **Layout Rows** assigns consecutive character numbers across rows.
- **Layout Cols** assigns consecutive character numbers down columns.
- **Edit as Bitmap** opens the selected character-cell rectangle as one live
  Bitmap editor.

Layout starts at the active character number, wraps at character 255, follows
the current Affects choices, and reveals the affected character slots in the
primary Character editor.

### Large-screen viewport

For logical screens larger than the safe canvas size, expand the viewport
disclosure below the editor. Set its starting column and row and the number of
cells shown. Keyboard cursor movement automatically brings the focused cell
back into view.

## Character editor

The upper part edits one shared character bitmap. The lower part browses all
256 character slots.

### Primary and additional editors

The first Character editor is permanent and includes **Sync to screen**. With
sync enabled, the Screen anchor cell selects the character, CHAR colour, and MC
preview state. Disable sync to inspect another character independently.

Additional Character editors are closable, have independent local focus and
preview state, and intentionally omit Sync to screen.

### Character controls

- **Character** chooses the slot from 0 to 255.
- **MC (Multicolor)** changes how the bitmap bytes are interpreted for editing;
  it does not save MC state on the character itself.
- **BG**, **Border**, **CHAR**, and **AUX** choose the pixel source.
- BG, Border, and AUX follow the shared registers.
- CHAR follows a synced screen cell. Without one it is shown in neutral grey,
  because character bitmap data has no saved colour.

Left-drag paints with the selected source. Right-drag paints BG. The complete
drag is one undoable transaction.

### Focused-character operations

- **Clear** removes every foreground pixel.
- **Copy/Paste** uses the local Character-editor clipboard.
- **Invert** reverses all bitmap bits.
- **Revert** restores the VIC ROM definition.
- **Horz/Vert** mirror the bitmap horizontally or vertically.
- **+90/−90** rotate square 8 × 8 characters.
- **Up/Down/Left/Right** shift with wraparound.
- **Show grid** controls the local pixel grid.

Rotation is unavailable for 8 × 16 characters because the selection is not
square. MC horizontal transforms preserve complete two-bit pixel pairs.

### Character set Grid and List

**List** is the default view and shows Index, Original ROM
Hires/MC previews, PETSCII value, Modified Hires/MC previews, modification
status, and project-wide usage count. **Grid** provides a compact visual palette.

The browser previews always use neutral grey for CHAR and the live shared
register colours for other sources. These are preview choices, not saved
character attributes.

In List view:

- Click a row to select it.
- Ctrl/Cmd-click toggles an additional row.
- Shift-click extends the range.
- The focused row remains distinct from the multi-selection.

### Character-set Operations menu

The menu acts on selected character slots:

- Revert, Invert, Clear, Copy, Paste, and Select All.
- **Select Screen Selection** selects characters referenced by the current
  Screen range.
- **Swap Pair** exchanges bitmap data in exactly two slots.
- **Smart Paste** and **Smart Pair Swap** also relocate matching references on
  every Screen.
- BG/BC, BG/CHAR, BG/AUX, BC/CHAR, BC/AUX, and CHAR/AUX exchange selector pairs
  in selected MC bitmaps.

All saved bulk operations are single global undo transactions.

## Bitmap editor

Open a Bitmap editor from **Screen → Graphics → Edit as Bitmap**. It is a live
view of the selected screen cells, not a detached image. External changes to
those screen cells or their characters appear immediately.

Each tile follows its screen cell's character number, CHAR colour, and MC state.
Reused character numbers remain linked, so painting one shared character changes
every place where it is used.

When every cell in the opened range is in MC mode, each character uses a 4 × 8
logical pixel grid. Selection, painting, transforms, copy/paste, and image import
use those four wide pixels per row; each logical pixel edits one two-bit selector.

### Bitmap drawing and selection

- **Select** drags a pixel rectangle. Hold Ctrl/Cmd to constrain it to a square.
- The yellow outline is the selected range; the brighter pixel is its anchor.
- Drag inside an existing selection to move its pixels. Hold Ctrl/Cmd while
  dragging to copy them instead. The dashed outline previews the destination.
- **Draw** paints continuously with the local VIC source chooser.
- BC and AUX sources are enabled only when every character cell touched by the
  current pixel selection uses multicolour mode. With no selection, the full
  bitmap is checked. Hires and mixed-mode selections offer BG and CHAR.
- Right-drag paints BG.
- **Character boundaries** toggles the strong tile lines.
- **Pixel grid** toggles the fine pixel lines.

### Pixel operations

- Select All, Fill, Clear, Copy, Paste, Revert, and Invert. **Fill** writes the
  currently selected VIC colour source across the pixel selection.
- **Import image…** opens a simple image chooser and preview. Import stretches
  the image to the current pixel selection and automatically maps it to the
  VIC colours available in each hires or multicolour character cell.
- Horz and Vert flips.
- **MC Horz** reverses two-bit MC pixels and requires an even,
  pair-aligned selection.
- Up, Down, Left, and Right shifts wrap within the selection.
- +90 and −90 rotation require a square selection.

Revert restores pixels to their state when that Bitmap editor was opened.
Every saved operation enters the same global project history.

## Keyboard shortcuts

Shortcuts apply when the Screen canvas has keyboard focus unless stated
otherwise.

- **Ctrl/Cmd+Z** — Undo.
- **Ctrl/Cmd+Shift+Z** or **Ctrl/Cmd+Y** — Redo.
- **Ctrl/Cmd+A** — Select the complete Screen.
- **Ctrl/Cmd+X** — Cut the Screen selection.
- **Ctrl/Cmd+C** — Copy the Screen selection.
- **Ctrl/Cmd+V** — Paste screen cells or external text at the Screen selection.
- **Escape** — Clear the current Screen selection.
- **Delete** — Clear the Screen selection.
- **Backspace** — Clear the preceding typing cell.
- **Arrow keys** — Move the Screen cursor.
- **Shift+Arrow** — Extend the Screen selection.
- **Enter** — Move the typing cursor to the next row.

The Bitmap canvas separately supports Ctrl/Cmd+A, C, and V for its local pixel
selection. **Delete** maps to Clear and changes every selected pixel to BG.

## Saving, loading, and autosave

Native project files preserve the complete project: name, target, palette,
background character, keyboard character base, registers, all character bitmaps, every screen, and
screen names and identifiers. Native files are versioned and older supported
schemas are migrated when loaded.

The browser also keeps an IndexedDB autosave. This is why closing and reopening
the browser can restore the previous work. Use **Project → New…** when you want
a clean document. Autosave is local browser storage and is not a substitute for
downloading named project files.

Downloaded files normally appear in the download location configured in the
browser.

## Legacy import and export

Legacy import supports character bytes, multiple screen and colour-RAM sections,
8- or 16-row characters, decimal/hexadecimal/binary byte syntax, and the old RLE
encoding. Missing legacy screens are restored to their original slots so the
project still contains Screens 1–5.

Non-fatal compatibility repairs are reported in the browser developer console.
Parse errors stop the import.

Legacy export is intended for source-code integration. It omits unused screens
and trailing unmodified ROM characters where possible. Native-only metadata,
such as stable identifiers, is not represented; use native Save for archival
project files.

## MINIGRAFIK mode

Choose **Project → New MINIGRAFIK drawing…** to reset the document to the
format required by the VIC-20 MINIGRAFIK viewer: 20 columns by 12 rows with
8 × 16 characters. Screen 1 is filled with characters 16–255 in the required
column-major order. This operation clears characters 16–255 and resets every
screen, so the editor asks for confirmation first.

Choose **Project → Export MINIGRAFIK…** to download Screen 1 as a 4,097-byte
`.prg` file. Export is refused unless the project still has the required
20 × 12, 8 × 16 geometry. **Project → Load MINIGRAFIK…** validates and loads a
MINIGRAFIK `.prg`, including its VIC colours, bitmap, and packed colour RAM.

## Troubleshooting

### My work returned after reopening the browser

This is autosave recovery. Choose **Project → New…** for a clean project, or
load another saved file.

### A character changed in several places

Those cells reference the same character number. This is how VIC character
graphics work. Assign or lay out separate character slots before editing if the
areas must differ.

### The character shape is invisible

The cell's CHAR colour may match the Background register, or its MC state may
interpret the bitmap differently. Check the collision warning, CHAR selector,
MC checkbox, and global colours.

### CHAR is grey in the Character browser

Grey means no screen-cell colour is being claimed. Character bitmap data has no
intrinsic CHAR colour. Enable Sync to screen and focus a cell to preview its real
colour.

### A transform button is disabled

Paste requires copied data. Pair swaps require exactly two character rows.
Rotation requires a square bitmap selection or an 8 × 8 character. MC Horz
requires an even, pair-aligned pixel selection.

### My Screen cursor is not accepting text

Choose Select mode, click a single cell, and ensure the canvas has focus. Typing
is deliberately inactive for a multi-cell selection and in Draw mode.

### Another window did not update

All independently loaded windows must use the same origin and local server
address. Reload a stale window. FlexLayout popouts opened from the current
workspace share the session directly.

### A large screen appears cropped

Use the viewport disclosure beneath the Screen editor to move or resize the
visible region. The logical document remains larger than the current canvas.

## Glossary

- **BG** — the shared Background colour register.
- **Border / BC** — the shared Border colour register/source.
- **AUX** — the shared Auxiliary colour register.
- **CHAR** — the foreground colour stored in a screen colour-RAM cell.
- **MC** — the colour-RAM bit that selects multicolour interpretation for a
  screen cell.
- **Hires** — one-bit, eight-pixel-wide character interpretation.
- **Screen code** — the character number stored in screen character RAM.
- **PETSCII** — Commodore's character code system; related to, but not identical
  to, screen codes.
- **Logical screen** — the complete editable cell grid, which may be larger than
  the visible viewport.
- **Viewport** — the portion of a logical screen currently rendered.
