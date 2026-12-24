# Devcontainer

## State kept across rebuilds

`devcontainer.json` mounts Docker volumes for the state that must survive a rebuild, and `post-create.sh` gives
them to `vscode` (volumes are created root-owned):

- `~/.ssh` (`ssh-keys`): git over SSH.
- `~/.config/gh` (`gh-config`): the GitHub CLI login. Run `gh auth login` once; later rebuilds keep it.
- `~/.claude` (per container): Claude Code settings and history.
- Cline and Kilo state (`cline-*`, `kilo-*`).

Everything else in `~` is lost on a rebuild. The `claude-code` feature installs Claude Code with npm as root,
so `post-create.sh` also gives that package to `vscode`, which lets `claude update` run without `sudo`.

## Manual jekyll start

```bash
.devcontainer/post-start.sh
```

```bash
.devcontainer/start-jekyll.sh
```

Check logs:

```bash
tail -f /tmp/jekyll.log
```

Stop Jekyll:

```bash
kill $(cat /tmp/jekyll.pid 2>/dev/null || true)
```

## Timelapses

The Timelapses area is data-driven so content can grow without touching templates. A timelapse is shown
by the still-image player; the pages that have not moved to it yet still embed a HoloMap export (see
[HoloMap pages](#holomap-pages-being-replaced)). Both kinds work side by side.

### How it is structured

- `_data/timelapses.yml` — the single source of truth for the index. A flat list of
  items, each with:
  - `copy_id`: stable id used to derive the locale keys (`timelapses_<copy_id>_title` / `_desc`).
  - `section`: underscore id used for grouping and as the section-title locale-key suffix
    (e.g. `mining` → `timelapses_section_mining_title`).
  - `section_slug`: URL path segment for the section (may contain hyphens).
  - `slug`: URL path segment for the item, and its key in `_data/timelapse_frames.json`.
  - HoloMap items only: `type: holomap`, `asset`, `poster`, `poster_width`, `poster_height`, `size_mb`.
  The index groups items by `section` automatically.
- Content from the image pipeline (never edited here):
  - `_data/timelapse_frames.json` — one entry per player page, keyed by `slug`: `src` (its
    `frames.json`), `poster` (the reference image the page opens with), `width`, `height`, `images`,
    `first`, `last`, `size_mb`. It lists every page delivered so far.
  - `assets/timelapses/<slug>/<version>/` — the WebP images and `frames.json` of one version.
  - `assets/js/timelapse-player.js`, `assets/css/timelapse-player.css` — the player. Changes to them
    are made in the pipeline and arrive in a content branch.
- `_includes/timelapse-media.html` — decides how an item is shown: the player when its `slug` is a
  key of `_data/timelapse_frames.json`, otherwise the HoloMap. It also gives the poster used by the
  cards and the home tiles.
- `_data/locales/{en,pt-BR}.yml` — per-item copy (`timelapses_<copy_id>_title` and
  `timelapses_<copy_id>_desc`), section headings (`timelapses_section_<section>_title`) and the
  instructions shown next to the player (`timelapses_player_instructions`). Keep both languages in sync.
- `_includes/timelapses-content.html` — renders the index (sections + cards linking to
  detail pages). Uses the `check-locales` data-driven idiom, so do not rename the
  `copy_id`/`_title`/`_desc` keys without updating the script.
- `_includes/timelapse-detail.html` — shared include for a single timelapse detail page
  (hero, player or HoloMap, localized copy, back link).
- Detail pages: `timelapses/<section_slug>/<slug>.md` (en) and the `.pt-BR.md` twin, each
  with `timelapse_id: <copy_id>` and a permalink matching
  `/timelapses/<section_slug>/<slug>/` (and `/pt-BR/...`).

### Adding a timelapse

The images arrive from the image pipeline in a content branch (`timelapses/<date>`) that adds
`assets/timelapses/<slug>/<version>/` and the page's entry in `_data/timelapse_frames.json`. On a
branch of the site that includes it:

1. Add the item to `_data/timelapses.yml`: `copy_id`, `section`, `section_slug` and a `slug` equal to
   its key in `_data/timelapse_frames.json`. Nothing else: the images, poster and size come from the
   data file.
2. Add the matching `timelapses_<copy_id>_title` / `_desc` keys in both locale files, plus a
   `timelapses_section_<section>_title` key if the section is new (and its `when` line in
   `_includes/timelapses-content.html`).
3. Generate the detail pages:

   ```bash
   ruby scripts/generate-timelapse-pages
   ```

   This creates `timelapses/<section_slug>/<slug>.md` (en) and `.pt-BR.md` for every
   item in `_data/timelapses.yml`, setting `timelapse_id` to the item's `copy_id`,
   permalinks to `/timelapses/<section_slug>/<slug>/` (and `/pt-BR/...`), and
   front matter `title`/`description` derived from the locale catalogs. Run it again after
   changing a title or description.
4. Run `ruby scripts/check-locales` (key parity, detail pages, and every file named by
   `_data/timelapse_frames.json` and its `frames.json`), then a clean production build.
5. Optionally show it on the home page (`_data/home.yml`).

### Updating a timelapse

New images of an existing timelapse arrive the same way: the content branch adds a new
`assets/timelapses/<slug>/<version>/`, deletes the old version's folder and updates the entry in
`_data/timelapse_frames.json`, in one commit. Merging it is the whole update: no template, no
`_data/timelapses.yml` change, and the cards and home tiles follow the new poster.

If an old version's folder is still there after the merge, delete it:
`ruby scripts/check-locales` fails on any folder under `assets/timelapses/` that the data file does
not name. When the images change what the page shows (a new camera, for instance), update the
title and description in both locale files and run `ruby scripts/generate-timelapse-pages`.

A page that moves from a HoloMap to the player: remove `type`, `asset`, `poster`, `poster_width`,
`poster_height` and `size_mb` from its item in `_data/timelapses.yml`.

### HoloMap pages (being replaced)

The pages without an entry in `_data/timelapse_frames.json` still embed a Panel/HoloMap HTML export
via an `<iframe>` (the item's `asset` path, under `assets/holomaps/`). No new HoloMap is added; the
rest of this section only matters until every page has the player, when `assets/holomaps/`,
`scripts/prepare-holomap`, `scripts/holomap-posters`, the sitemap rule for that folder in
`_config.yml` and the html-proofer `--ignore-files` exception are removed.

The raw export ships with a light UI that clashes with the dark site theme, so it is
post-processed before publishing:

- Dark background + text color on `<html>`/`<body>` (`#0A1120` / `#EAF0FB`).
- Dark Bokeh toolbar background (`#0A1120`).
- A shadow-DOM style fix (`data-scitekno-fix`) that recolors the Bokeh slider, polled until
  the widgets mount.

The `prepare-holomap` script applies these (idempotent — safe to re-run):

```bash
ruby scripts/prepare-holomap <exported.html> assets/holomaps/<copy_id>_cb4_pan10.html
```

With a poster, the page shows the first frame and a "Load interactive timelapse · N MB" button,
loads the export only on click, and the gallery tile gets a thumbnail. To refresh posters:

```bash
npm install --prefix /tmp/holomap-tools sharp    # once, outside the repo
NODE_PATH=/tmp/holomap-tools/node_modules node scripts/holomap-posters [copy_id ...]
```

It writes `assets/images/timelapses/<slug>.webp` and fills in `poster`, `poster_width`,
`poster_height` and `size_mb` for the item in `_data/timelapses.yml`.
