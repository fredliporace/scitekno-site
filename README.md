# scitekno site

Source of [scitekno.com.br](https://scitekno.com.br), the website of scitekno: satellite image processing pipelines
and cloud infrastructure for Earth observation ground segments, with interactive satellite timelapses.

- Static site built with Jekyll 3.10 through the `github-pages` gem, so only plugins on the GitHub Pages allow-list
  can be used.
- Bilingual: English at `/`, Brazilian Portuguese at `/pt-BR/`. All user-facing text lives in
  `_data/locales/{en,pt-BR}.yml`. Each page has a twin per language with a mirrored permalink.
- Pages are in the repo root and `timelapses/`; templates in `_layouts/` and `_includes/`; data in `_data/`;
  helper scripts in `scripts/`.

The rules for working on the site (i18n, links, assets, checks) are in
[`.clinerules/jekyll-github-pages.md`](.clinerules/jekyll-github-pages.md). Claude Code, Cline and Kilo read them too.

## Run it locally

Open the repo in VS Code and choose **Dev Containers: Reopen in Container**. The devcontainer
(`.devcontainer/`) provides Ruby 3.3 and Node 22. Then:

```bash
bundle install
bundle exec jekyll serve --livereload --host 0.0.0.0 --port 4000
```

The site is served at <http://localhost:4000/>. After changes to `_config.yml`, plugins, routing or locales, stop the
server, run `rm -rf _site` and start it again: watch mode doesn't remove stale output.

## Deploys and previews

- **Production:** GitHub Pages builds and publishes `main` natively (Settings → Pages → Deploy from a branch →
  `main`, `/ (root)`). There is no Actions deploy workflow. Pushing or merging to `main` publishes the site. The
  custom domain comes from `CNAME`.
- **Branch previews:** Cloudflare builds previews of other branches. `wrangler.jsonc` tells it to serve the built
  `_site` directory as static assets. The build command, Ruby version and which branches get previews are set in
  the Cloudflare dashboard, not in this repo.

Work on a branch and merge to `main` through a pull request.

## CI checks

`.github/workflows/checks.yml` runs on every pull request, on pushes to `dev` and on demand. It only checks; it
never deploys. Its steps, and how to run each one in the devcontainer:

| Check | Local command |
| --- | --- |
| Production build, no warnings (the github-pages gem's Faraday notice is the one allowed line) | `JEKYLL_ENV=production bundle exec jekyll build` |
| Locale key parity, language twins, timelapse data | `ruby scripts/check-locales` |
| Markdown lint | `ruby scripts/lint-markdown` |
| Internal links, images, scripts, Open Graph URLs | html-proofer, below |
| Lighthouse: accessibility and SEO ≥ 0.95; performance ≥ 0.95 and page weight ≤ 1.5 MB (warnings) | Lighthouse CI, below |

html-proofer is not in the Gemfile (GitHub Pages doesn't need it). Install it once, then check the build:

```bash
gem install html-proofer -v '~> 5.0' --no-document
htmlproofer _site --disable-external --checks Links,Images,Scripts,OpenGraph,Favicon \
  --ignore-files '/assets\/holomaps\//' --swap-urls '^https\://scitekno\.com\.br/:/'
```

Lighthouse CI reads `lighthouserc.json` and tests the static build in `_site`. It needs Chrome or Chromium, which
the devcontainer doesn't include: point `CHROME_PATH` at one, or rely on the CI run.

```bash
npx --yes @lhci/cli@0.16.1 autorun
```

Reports are written to `.lighthouseci/` (git-ignored); in CI they are attached to the run as an artifact.

`.github/workflows/links-weekly.yml` checks the external links every Monday. It never runs on pull requests.

To make the checks block merges, the repo owner adds a branch protection rule (or ruleset) for `main` in the GitHub
settings that requires the `site` status check of the `checks` workflow to pass.

## Parallel work in worktrees

`scripts/wt` builds independent changes side by side, each in its own git worktree on a `wt/<slug>` branch, with its
own preview server on ports 4001–4019. `scripts/wt list` shows them; run `scripts/wt` without arguments for all
commands. The workflow is described in `.clinerules` under "Parallel work in worktrees".

## Adding a timelapse

See [`.devcontainer/README.md`](.devcontainer/README.md#timelapses): data file, locale keys, generated detail pages,
HoloMap preparation and posters.
