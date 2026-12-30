# scitekno Site — Development Rules (Jekyll + GitHub Pages)

## Build & preview

- Before serving the pages with jekyll check if the server is already
  running with `ps aux | grep jekyll`. If the server is running then use port 4000 to check
  the current site status, do not restart the jekyll server.
  Port 4000 serves the main checkout only: inside a worktree, use `scripts/wt` instead (see
  "Parallel work in worktrees").
- Always use Bundler: `bundle install`, then
  `bundle exec jekyll serve --livereload --host 0.0.0.0 --port 4000` (port 4000 forwarded).
- Never run `jekyll`/`gem` with `sudo`; use the devcontainer.
- Do not hand-edit `Gemfile.lock`; regenerate via `bundle install`/`bundle update`.
- After any plugin/routing/i18n change, **restart the server from a clean build**: stop the
  running server, then run `rm -rf _site` before
  `bundle exec jekyll serve --livereload --host 0.0.0.0 --port 4000`.
  Watch-mode regeneration does NOT delete orphaned files from `_site`, so stale output can
  linger and produce wrong URLs or directory listings instead of the page.

## GitHub Pages / deploy constraints

- This site deploys via **native GitHub Pages push-to-deploy** from `main` (no Actions *deploy*
  workflow). Settings → Pages → Build and deployment → Source: **Deploy from a branch** → `main` → `/root`.
- A check-only workflow (`.github/workflows/checks.yml`) runs on pull requests (and pushes to
  `dev`); it never deploys. It must pass before merging to `main`: the "Protect main" ruleset requires
  its `site` job, which passes only if all the other jobs did. Keep that job's name. Do not turn the
  workflow into a deploy workflow without changing this section first.
- Cloudflare builds every push with `scripts/ci-build`: branches as previews, `main` on the Worker's own address, where
  production is moving (README, "Deploys and previews"). A failed check there means no deploy. Never put `routes` or a
  custom domain in `wrangler.jsonc`: a deploy must not be able to change DNS.
- Response headers on Cloudflare are in `_headers`. After a change there or in `wrangler.jsonc`, run
  `scripts/ci-build && scripts/check-hosting <address>` on the preview.
- The `CNAME` file at the repo root sets the custom domain `scitekno.com.br`; with a custom
  domain `baseurl` is normally `""` unless the site is later served from a subpath.
- Only the `github-pages` gem is used (Jekyll pinned to 3.10.0). **Do NOT add plugins that
  GitHub Pages does not allow-list** — the native build cannot load them.
- To reproduce production output locally, run `bundle exec jekyll build` after a clean
  `bundle install`; keep the local Gemfile in sync with what GitHub Pages provides so local
  and deployed environments match (this avoids `Liquid syntax error: Unknown tag` failures).
- GitHub Pages publishes root `.md` files even without front matter. Add new repo-only files
  (docs, tool config) to `exclude:` in `_config.yml`. Setting `exclude:` replaces Jekyll's
  default list, so keep `vendor` and `node_modules` in it (CI installs gems into `vendor/bundle`).
- In `_config.yml`, never start a `defaults:` scope path with `**`: Jekyll runs the glob again for every
  page and file, `vendor/bundle` included, and the CI build goes from 1 s to over 12 s. The pt-BR scope
  names its folders (`{*,timelapses/**/*}.pt-BR.md`): add any new folder of pages to it, or its pt-BR
  pages get the English share image.

## Source organization (Jekyll conventions)

- Pages in root or `_pages/`; layouts in `_layouts/`, partials in `_includes/`,
  structured data in `_data/` (`.yml`/`.yaml`).
- Pages live in root; keep markdown content in `.md` files with front matter and
  let Jekyll render it.
- Use `{% include %}` for header/footer/nav; avoid duplicating markup.
- Put reusable CSS in `assets/css/main.scss` or the layout, NOT inline per page.

## Experiments live on separate git branches

- Site redesign experiments are developed on their own git branches. When an experiment is
  finished it is merged into `main`. There is no longer an in-repo sandbox/experiment
  directory structure — all work happens directly against the site source on a branch.

## Parallel work in worktrees (`scripts/wt`)

- Each change (e.g. a `REVIEW.md` item) is built in its own git worktree on branch `wt/<slug>`,
  created from `main` as it is on GitHub: `scripts/wt new <slug>`. Independent changes can run
  in parallel. Worktrees live in `~/worktrees/scitekno-site/<slug>`, outside the
  main checkout (`/workspaces/scitekno-site`). `~` is not a mounted volume, so commit before a
  container rebuild.
- Each worktree has its own preview server on its own port (4001–4019, LiveReload on
  35730–35748); `scripts/wt list` shows the URLs. If a preview doesn't open outside the
  container, `scripts/wt open` forwards its port through VS Code. Inside a worktree, use
  `scripts/wt serve | restart | stop | log`, never the port-4000 server.
  `scripts/wt restart` is the clean restart required after plugin/routing/i18n changes.
- `REVIEW.md` exists only in the main checkout. From a worktree, read it at
  `/workspaces/scitekno-site/REVIEW.md`; never copy it into the worktree or edit it there.
  Status updates are made in the main checkout once the pull request is merged (it is then live).
- Commit on `wt/<slug>` only. Run the quality checks below inside the worktree before handing
  it over for review.
- `scripts/wt pr <slug>` makes and commits the timelapse share images that are missing or out of date,
  runs `check-locales`, `lint-markdown` and a production build, pushes the branch (Cloudflare builds
  its preview) and opens a pull request into `main`. Push only with the
  owner's approval. The owner checks the preview and merges the pull request on GitHub with a merge
  commit; never merge into `main` locally. Then `scripts/wt rm <slug>` removes the worktree and
  the branch (here and on GitHub) and updates the main checkout, and `scripts/wt sync <other>`
  brings the change into each remaining worktree.
- Every merge into `main` deploys, and each branch is checked on its own. When a pull request
  shows conflicts because another one was merged first, run `scripts/wt sync <slug>`, resolve,
  commit and push. Work that needs an unmerged change waits for it, or goes on the same branch.
- Parallel branches share the locale catalogs: add new keys next to the related existing keys,
  never at the end of the file, so merges don't conflict.

## i18n — data-driven, plugin-free (HARD CONSTRAINT)

- All user-facing copy lives in `_data/locales/**/*.yml`, keyed by stable string IDs. Never
  hardcode user-facing text in templates/pages.
- Templates resolve the locale catalog, then `{{ t.key }}`:
  - Catalog:
    `{% assign t = site.data.locales[page.lang] | default: site.data.locales[site.default_lang] %}`
- Per-language routing via front matter:
  - `index.md` → `lang: en`, `permalink: /`
  - `index.pt-BR.md` → `lang: pt-BR`, `permalink: /pt-BR/`
- `title`/`description` stay in each page's front matter (they vary per page); do NOT put
  them in `_data/locales/*.yml`.
- Keep a visible language switcher (`_includes/lang-switcher.html`, included by the footer)
  and set `<html lang="{{ page.lang | default: site.lang | default: 'en' }}">`.
- The switcher uses plain Liquid (`site.languages`, `site.default_lang`, `page.lang`) —
  never Polyglot tags such as `static_href` or `{% I18n_Headers %}`.
- All permalinks in `<a href>` attributes must be language-aware. Never hardcode a path that
  omits the `page.lang` conditional. Every internal link in templates, partials, and pages must
  resolve to the correct language subtree (e.g. `/` for en, `/pt-BR/` for pt-BR).
  Pattern: `href="/{% if page.lang == 'pt-BR' %}pt-BR/{% endif %}..."`.
  When validating pages, switching language must keep all navbar, footer, and content links
  inside the current language subtree. If any link points to the wrong language subtree after
  a language switch, that is a regression.

## Content & i18n copy

- User-facing copy defaults to English with PT-BR translation; Brazilian legal entity in footer.
- Keep `contact@scitekno.com.br` consistent everywhere.
- The footer (`_includes/footer.html`) links to the company's LinkedIn page and X account, the same addresses in both
  languages. Like the contact links, they carry `data-goatcounter-click` and `data-goatcounter-title`, so GoatCounter
  counts their clicks (`social-linkedin-footer`, `social-x-footer`).
- Translation catalogs live under `_data/locales/`, one file per language:
    `_data/locales/{en,pt-BR}.yml`            (top level)
  Keep the two language files in sync. Before committing, run
  `ruby scripts/check-locales` to verify key parity between languages.

## Assets & links

- Use relative URLs / `{{ site.baseurl }}` so links work under any baseurl or language subpath.
- Fonts are self-hosted: the woff2 files and their OFL licenses in `assets/fonts/`, the `@font-face` rules in
  `_sass/scitekno/_fonts.scss`, preloaded in `_includes/header.html`. Never add Google Fonts or other third-party
  font requests.
- Brand colors, fonts and radius come from the scitekno brand kit, copied into `_sass/scitekno/` (`$sk-*` and
  `--sk-*`). Don't hard-code colors: use the tokens, or the `--em-*` palette that each section's surface class
  (`em-surface--ink|ink2|white|paper|teal` in `assets/css/main.scss`) sets for its components.
- Never edit the kit's copies (`_sass/scitekno/`, the fonts and licenses in `assets/fonts/`, the logo files in
  `assets/images/brand/`, `favicon.ico`, `apple-touch-icon.png`): change the kit, then run
  `scripts/sync-brand <kit checkout>` (README, "Brand"). The kit is in a private repository: never name or link it
  here.
- Respect `prefers-reduced-motion` for animations.
- Asset budget: no newly committed file over 5 MB, and every page under 1.5 MB transferred before
  user interaction (Lighthouse `total-byte-weight`, a warning in CI). The timelapse player opens with
  its poster and downloads the other images only when the visitor uses it.

- When adding centered content blocks (animations, widgets, hero elements), always use explicit
  centering: `margin: X auto Y` for block elements, or Bootstrap utilities like
  `justify-content-center` / `text-center`. Do not rely on parent container alignment alone
  for signature/centered elements. Verify centering visually when adding new block-level elements
  with constrained widths.

## Timelapses (still-image player)

- The images (`assets/timelapses/<slug>/<version>/`), `_data/timelapse_frames.json` and the player
  (`assets/js/timelapse-player.js`, `assets/css/timelapse-player.css`) come from the image pipeline in
  a content branch (`timelapses/<date>`). Never edit them here: report what the pages need, and the
  change is made at the source.
- Each `_data/timelapses.yml` item's `slug` is its key in `_data/timelapse_frames.json`
  (`_includes/timelapse-media.html`); `ruby scripts/check-locales` fails on an item without one.
- New timelapse: merge the content branch, then add the item to `_data/timelapses.yml` (`copy_id`,
  `section`, `section_slug`, `slug`), its title and description in both locale files (and the section
  title if new), and run `ruby scripts/generate-timelapse-pages`.
- Updated images: merging the content branch is the whole update (new version folder, the old one
  removed, new data entry). No template or `_data/timelapses.yml` change; delete an old version folder
  if one is left (`ruby scripts/check-locales` fails on it). If the images change what the page shows,
  update its title and description and regenerate the pages.
- Share images: each detail page's link preview is `assets/images/timelapses/<slug>{,.pt-BR}.jpg`, made
  from the poster and the title by `ruby scripts/make-share-images`. `scripts/generate-timelapse-pages` and `scripts/wt pr`
  run it; without `scripts/wt`, run it after merging a content branch and commit the result. Keep the
  file names stable, so that an update can't break a preview that is already shared.
- Steps and details: `.devcontainer/README.md`, "Timelapses".

## Quality / checks

- Validate YAML (`_config.yml`, `_data/*.yml`) and front matter before committing.
- `bundle exec jekyll build` must be clean (no errors/warnings) before pushing. The only allowed
  stderr line is the github-pages gem's notice "To use retry middleware with Faraday v2.0+,
  install `faraday-retry` gem"; CI fails on anything else.
- `markdownlint` on `.md` files (extension installed in devcontainer).
- Run `ruby scripts/check-locales` to confirm locale key parity (`_data/locales/{en,pt-BR}.yml`).
- **Before finishing ANY task**, the VS Code Problems tab must show no issues for repo files.
  - Run `ruby scripts/lint-markdown` and confirm it exits 0 (`--fix` auto-fixes what it can,
    then re-run). It runs markdownlint-cli2, the same engine as the VS Code extension, with all
    rules from `.markdownlint.json`, so CLI and editor agree. It needs Node >= 22 (devcontainer
    node feature); exit 2 means the linter could not run, which is not a pass.
  - If your tools can read VS Code diagnostics (e.g. Claude Code's `getDiagnostics`), also
    confirm the Problems tab is empty for the files you edited.
  - Ignored files are listed in `.markdownlint-cli2.jsonc` (`REVIEW.md`, `_site/`, `.kilo/`
    and anything git-ignored). Add private or generated markdown there, not per-file disables.
- `ruby scripts/check-locales` also fails when a page has no language twin under the mirrored
  permalink (except pages with `noindex: true`, like the 404 page), when a `_data/timelapses.yml`
  item lacks its detail pages or its `_data/timelapse_frames.json` entry, when an entry lacks its
  files or an image its `frames.json` lists, when `assets/timelapses/` holds a folder
  the data file does not name, and when a locale value has
  leading/trailing whitespace. It fails on an item without its share images too, and only warns when
  one was made from an earlier poster or title. Repo docs (`.md` without `layout:`, or `published: false`) are skipped.
- `scripts/ci-build` is the one command to run before finishing: `JEKYLL_ENV=production bundle exec jekyll build`,
  `ruby scripts/check-locales`, `ruby scripts/lint-markdown` and html-proofer, in order. CI
  (`.github/workflows/checks.yml`, `checks` job) and the Cloudflare builds run the same script. At the same time, CI
  runs Lighthouse in one job per page. To run the last two by themselves after a production build:
  - html-proofer (not in the Gemfile; install it with
    `gem install html-proofer -v '~> 5.0' --no-document`, no `sudo`):
    `htmlproofer _site --disable-external --checks Links,Images,Scripts,OpenGraph,Favicon --swap-urls '^https\://scitekno\.com\.br/:/'`
  - Lighthouse CI: `npx --yes @lhci/cli@0.16.1 autorun` (config in `lighthouserc.json`, tests the
    static `_site`). It needs Chrome/Chromium, which the devcontainer lacks: set `CHROME_PATH`,
    or rely on the CI run. Accessibility and SEO below 0.95 fail it; performance below 0.95 (median
    of the three runs) is a warning. A new URL in `lighthouserc.json` also needs one more number in
    `matrix.page` in the workflow; the jobs fail if the two don't match.
  - Keep the commands here, in `README.md` and in the workflow in step.
- `.github/workflows/links-weekly.yml` checks external links weekly; it never blocks pull requests. It skips
  linkedin.com and x.com, which refuse automated requests.

## Review backlog (`REVIEW.md`)

- `REVIEW.md` is private and git-ignored; this repo is public. Never commit it, and don't copy its
  open findings into commits, issues or pull requests. If it isn't in the working folder, ask the user.
- When you complete a `REVIEW.md` backlog item, verify it, then mark it in both places before
  finishing the task:
  - the backlog: set its Status to `✅ Done YYYY-MM-DD` (append that to the bullet where the
    list has no Status column);
  - the finding (e.g. `### V2`): add a `- **Status:** ✅ Done YYYY-MM-DD.` line at the top,
    saying how it was verified.
- If only part of an item is done, or the user has to do a step (e.g. a GitHub setting), leave it
  Open and say what remains. Mark it done once the user confirms.
- After changing `REVIEW.md`, run `scripts/backup-private -m "<message>"`. Always ask the user for
  the commit message first and pass it unchanged; never write one yourself. If it fails because
  there is no GitHub login, ask the user to run it.

## Secrets & git

- Never commit secrets/API keys; SSH keys come from the mounted volume.
- Do not commit generated `_site/` (already in `.gitignore`).

## Mobile / Desktop support

- The site must work on mobile and desktop, with components such as navbars being collapsible on mobile.
