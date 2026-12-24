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

The Timelapses area is data-driven so content can grow without touching templates.

### How it is structured

- `_data/timelapses.yml` — the single source of truth for the index. A flat list of
  items, each with:
  - `copy_id`: stable id used to derive the locale keys (`timelapses_<copy_id>_title` / `_desc`).
  - `section`: underscore id used for grouping and as the section-title locale-key suffix
    (e.g. `mining` → `timelapses_section_mining_title`).
  - `section_slug`: URL path segment for the section (may contain hyphens).
  - `slug`: URL path segment for the item.
  - `type` / `asset`: render type and path to the holomap iframe asset.
  The index groups items by `section` automatically.
- `_data/locales/{en,pt-BR}.yml` — per-item copy (`timelapses_<copy_id>_title` and
  `timelapses_<copy_id>_desc`) and section headings (`timelapses_section_<section>_title`).
  Keep both languages in sync.
- `_includes/timelapses-content.html` — renders the index (sections + cards linking to
  detail pages). Uses the `check-locales` data-driven idiom, so do not rename the
  `copy_id`/`_title`/`_desc` keys without updating the script.
- `_includes/timelapse-detail.html` — shared include for a single timelapse detail page
  (hero, iframe, localized copy, back link).
- Detail pages: `timelapses/<section_slug>/<slug>.md` (en) and the `.pt-BR.md` twin, each
  with `timelapse_id: <copy_id>` and a permalink matching
  `/timelapses/<section_slug>/<slug>/` (and `/pt-BR/...`).

### Adding or updating a timelapse

1. Add/adjust the item in `_data/timelapses.yml` (and a `section` entry if it is new).
2. Add the matching `timelapses_<copy_id>_title` / `_desc` keys in both locale files, plus a
   `timelapses_section_<section>_title` key if the section is new.
3. Generate the detail page(s):

   ```bash
   ruby scripts/generate-timelapse-pages
   ```

   This creates `timelapses/<section_slug>/<slug>.md` (en) and `.pt-BR.md` for every
   item in `_data/timelapses.yml`, setting `timelapse_id` to the item's `copy_id`,
   permalinks to `/timelapses/<section_slug>/<slug>/` (and `/pt-BR/...`), and
   front matter `title`/`description` derived from the locale catalogs.
4. Run `ruby scripts/check-locales` to confirm key parity, then
   `bundle exec jekyll build` (clean build: `rm -rf _site` first after routing/data changes).

### Holomap assets

A timelapse detail page embeds a Panel/HoloMap HTML export via an `<iframe>` (the item's
`asset` path). The raw export ships with a light UI that clashes with the dark site theme,
so it must be post-processed before publishing. The expected presentation fixes are:

- Dark background + text color on `<html>`/`<body>` (`#0A1120` / `#EAF0FB`).
- Dark Bokeh toolbar background (`#0A1120`).
- A shadow-DOM style fix (`data-scitekno-fix`) that recolors the Bokeh slider, polled until
  the widgets mount. This was first applied to `assets/holomaps/brumadinho_cb4_pan10.html`.

Apply these automatically with the `prepare-holomap` script (idempotent — safe to re-run):

```bash
ruby scripts/prepare-holomap <exported.html> assets/holomaps/<copy_id>_cb4_pan10.html
```

For example, from the Arena da Baixada export:

```bash
ruby scripts/prepare-holomap video_holomap_pansharpened.html assets/holomaps/arena_baixada_cb4_pan10.html
```

Then point the item's `asset` in `_data/timelapses.yml` at the generated file
(e.g. `assets/holomaps/arena_baixada_cb4_pan10.html`) and rebuild. The exported source
files are not versioned — they are only the format you receive when adding a new timelapse.

### Posters (optional)

Without a poster, the detail page embeds the export directly, as described above. With one, it
shows the first frame and a "Load interactive timelapse · N MB" button, loads the export only
on click, and the gallery tile gets a thumbnail. To add or refresh posters after
`prepare-holomap`:

```bash
npm install --prefix /tmp/holomap-tools sharp    # once, outside the repo
NODE_PATH=/tmp/holomap-tools/node_modules node scripts/holomap-posters [copy_id ...]
```

It writes `assets/images/timelapses/<slug>.webp` and fills in `poster`, `poster_width`,
`poster_height` and `size_mb` for the item in `_data/timelapses.yml`. Re-run it after
re-exporting a HoloMap, so `size_mb` stays right.
