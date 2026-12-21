# Changelog

Each entry is a site version. Entries that come with a Master set release also list the index changes;
the full per-file diff is in `changes/<date>.md`. The site version is `SITE_VERSION` in `index.html` (shown in the footer).

## 1.3.0 · 2026-12-21 (site only)

- Find a box: a line above the footprint grid shows the hovered size in mm, such as "4 × 6 = 220 × 330 mm · 2H = 39 mm tall", or the selected size when you're not hovering.
- Find a box: enter the length, width and height of your object to see the smallest boxes it fits in.
- Print list: a new tab that collects the files you want to print, with quantities, Copy list and Download CSV. It's saved in your browser.
- Plan a drawer: drag over the grid to place Regular, Stackable or Split boxes. They're included in the file list and in the shared link, and the site warns when a box is too tall for the drawer or too big for your print bed.
- Plan a drawer: if a shared link replaces a plan with boxes, your own plan is kept and you can restore it.
- On phones and tablets the tabs have their own row, so the header no longer runs off the screen.
- CSV files open in Excel with the right characters, such as Ø.

## 1.2.1 · 2026-12-21 (site only)

- If the file index can't be downloaded, the page says so and offers **Try again** instead of showing "Loading index…" forever.
- The size buttons in the footprint grid have a label for screen readers, such as "4 by 6, 220 by 330 mm".
- Start-up ran twice: the index was downloaded twice and two 3D previews were drawn on top of each other.

## 1.2.0 · 2026-12-21 (site only)

- Find a box: hovering a size in the footprint grid tints the cells to its left and above it, and highlights its W and D numbers, so you can see which size you're picking. It also works with the keyboard, and on the Edgegrid grid (grid count × gap).

## 1.1.1 · 2026-12-21 (site only)

- Browse: folders with more than 300 files were cut off without a word (Edgegrids has 540). There is now a **Show more** button.
- Search: `5mm` no longer also finds `15mm` and `25mm`, and sizes can be typed with `×` (`2×3`).
- Plan a drawer: **Copy path** uses backslashes when your Master set folder is a Windows path, like the other copy buttons. The file list no longer breaks when a corner filler and an edge strip use the same file. The picked piece is cleared when the plan changes.
- Shared plan links: a custom printer with the same name but another bed size is added next to yours instead of using your bed size. An emptied clearance field is kept as 0.
- 3D preview: the site works without WebGL (links and tabs used to stop working), dragging works on touch screens, and it no longer redraws its canvas every frame on scaled displays or leaks memory per file.
- Copy buttons only say "Copied" when the copy worked. A `#d=<folder>` link without a view opens Browse.
- The index builder also recognises `P2S` and `X2D` in file names.

## 1.1.0 · 2026-12-14 (site only)

- Printer presets: added the Bambu Lab **P3C** (256 × 256 mm) and **H3C** (330 × 320 mm), from Bambu's buying guide. The index builder also recognises `P3C` and `H3C` in file names, ready for when the Master set ships print projects for them.
- Printer presets: added the **P2S** (256 × 256 mm), **X2D** ("main nozzle" 256 × 256 mm and "both nozzles" 235.5 × 256 mm) and **H2C** ("single nozzle" 325 × 320 mm and "both nozzles" 300 × 320 mm), from Bambu's spec pages, buying guide and wiki.
- Plan a drawer links are shareable: the URL carries the drawer size, clearances, edge placement, corner fill and printer (`#plan&w=560&dp=470&p=Bambu Lab|H3C`). A custom printer travels with its bed size and is added to the other person's "My printers". A **Share link** button sits next to Download CSV.
- Unit tests for the drawer planner: `node --test "test/*.test.js"` (no dependencies).

## 1.0.0 · 2026-05-26 · May 26th release (first index)

**Master set contents:** 7,303 files in 136 folders (7,206 STL, 81 3MF, 15 PDF, 1 PNG).

**Known quirks in the source files**
- Stackable 4H and 5H files have the wrong height in their names. The folder is correct (verified by measuring).
- `organizers/four cup 2x3` contains a bottom named `2x2`. It measures 164.5 mm wide, so it is really the 2x3 bottom.
- Full verified rename list (161 files): `docs/naming-issues-2026-05-26.md` / `.csv`.

**Site**
- First mockup: Find a box (style → height → footprint matrix), Search (sizes like `2x3`, heights like `4h`, `ø55`, free text), Browse (folder tree with guides), and a 3D preview generated from the file name.
- Find a box now has picture cards for each style: top, underside and cut-away views rendered from one STL per style. Added the Filler blank and Edgegrid styles; the Edgegrid matrix is grid count × gap in mm.
- A theme button cycles system → light → dark, and the choice is saved in the browser.
- Each PDF/PNG has a title, page count, description and tags (`data/docs.json`), and these are searchable.
- The Stackable naming warning only shows for this release.
- Links to Alexander's label generator (label.alch.shop): in the header, and as a card on each box that says which Box type and Width to pick. The generator has no URL parameters, so it can't be pre-filled.
- Public site shows a one-time "this is an index, not a download" notice with an "I understand" button (hidden on localhost), and Browse explains that files aren't hosted.
- The theme button is now the rightmost header control.
- Fixed: Browse crashed on load (tree read before the index loaded), the detail panel threw Alpine x-for errors, and Find a box could show 0 files from a stale cache. Shared links now open Browse at the file's folder. Added `tools/check_site.mjs` (headless smoke test).
- The preview placeholder now depends on the file type (PDF → browser or PDF reader, PNG → image viewer, 3MF → Bambu Studio, STL → slicer).
- Favicon matching the header logo. The Changes tab and the file warnings link to the naming-issues list, and the .md links open on GitHub.
- New **Plan a drawer** tab: enter the drawer size (and optionally height) and pick a printer, or add your own. It gives base grid tiles split to fit the bed, edge strips placed left/right/split and front/back/split, which box heights and stacks fit, and a printable file list (copy or CSV). Clicking a piece shows its file.
- Plan a drawer: the layout now uses the full page width and up to 75% of the screen height. It was drawn at 1 px per mm because `viewBox` wasn't applied. Thin strips have a wider invisible click area, and the clicked piece shows under the drawing with Copy path and Show in Browse. Corners can be filled: the plan adds a 1-grid edge piece per side and says what lengths to cut in the slicer. The file list shows these notes, and Copy and CSV include them.
- Printer presets: the H2D is now listed twice, "H2D, single nozzle" (325 × 320 mm) and "H2D, both nozzles" (300 × 320 mm), from Bambu's specs. The old "H2D (both nozzles)" entry had the single-nozzle size and moves to the single-nozzle option.
- Shareable views: the URL is `#<view>` (`#find`, `#plan`, `#search`, `#browse`, `#changes`), plus `&f=<file>`, `&q=<search>` or `&d=<folder>`. Tab changes add a history entry, so Back and Forward work. Old `#f=` and `#q=` links still open.
- The footer moved out of the side panel to the bottom of every page (it was missing on Plan a drawer). Clicking "Buy the files" or the footer alch.shop link releases a few red hearts that fade away; none appear if the system is set to reduce motion.
- Find a box: choosing a style or height now also selects a box (same footprint when it exists, otherwise 2×2 or the nearest size), so the 3D preview and details always follow. Before, only the size squares did.
- 3D preview: you can tilt below the model (drag up) to see the underside, with a soft light from below.
- Added `tools/naming_issues.mjs`. It regenerates the naming-issues list from the index plus your local Master set, and reproduces the 2026-05-26 list exactly (161 files, all confirmed by measurement).
- Footer invites contributions (fork, PR, issues). Added a PR template and issue forms.
- Optional local Master set path: "Copy path" then gives the full path on your computer.
- Guides in `data/guides.json` are drafts written from the folder structure. They still need checking against Alexander's videos and PDFs.
