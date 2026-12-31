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

- **Production:** Cloudflare builds each push or merge to `main` and publishes it on scitekno.com.br, in about
  6 minutes. The Worker `scitekno-site` serves the built `_site` directory as static assets (`wrangler.jsonc`), with
  the response headers in `_headers`. There is no Actions deploy workflow.
- **Branch previews:** Cloudflare builds a preview for each push to a branch. Opening a pull request starts no build of
  its own: it shows the preview of the branch's last push.
- **Backup:** for now, GitHub Pages still publishes `main` too (Settings → Pages; it needs the `CNAME` file). Visitors
  don't see it. To go back to it, set the four A records of `scitekno.com.br` in Cloudflare's DNS to "DNS only".
- **Cloudflare settings:** build triggers, Ruby version and the build command are set in the Cloudflare dashboard, not
  in this repo (Workers & Pages → `scitekno-site` → Settings → Builds). The build command is `scripts/ci-build`, for
  previews and for production: when a check fails, nothing is deployed and the version online stays. Domains and routes
  are also set in the dashboard, never in `wrangler.jsonc`, so that a deploy can't change DNS.
- **Failed builds:** `.github/workflows/cloudflare-build-failed.yml` opens an issue that mentions the owner, so GitHub
  emails them. Close it once the build is fixed. Cloudflare itself only comments on pull requests when a build starts.
- **Domain:** registered at registro.br, with its DNS at Cloudflare. The route `scitekno.com.br/*` sends the site to the
  Worker, and a redirect rule sends `www` to the main address. Keep Email Address Obfuscation and Rocket Loader off and
  Always Use HTTPS on: the first two rewrite the pages. The DNS zone also holds the records for email and other services.
- **Checking a host:** `scripts/ci-build && scripts/check-hosting <base URL>` compares every page and file a host
  serves with the build of the current commit. It also checks the redirects, the 404 page and the search engine header.

Work on a branch and merge to `main` through a pull request.

## CI checks

`.github/workflows/checks.yml` runs on every pull request, on pushes to `dev` and on demand. It only checks; it
never deploys. `scripts/ci-build` runs everything in the table except Lighthouse. What is checked, and how to run each
check by itself in the devcontainer:

| Check | Local command |
| --- | --- |
| Production build, no warnings (the github-pages gem's Faraday notice is the one allowed line) | `JEKYLL_ENV=production bundle exec jekyll build` |
| Locale key parity, language twins, timelapse data and share images | `ruby scripts/check-locales` |
| Markdown lint | `ruby scripts/lint-markdown` |
| Internal links, images, scripts, Open Graph URLs | html-proofer, below |
| Lighthouse: accessibility and SEO ≥ 0.95; performance ≥ 0.95 and page weight ≤ 1.5 MB (warnings) | Lighthouse CI, below |

The workflow has three kinds of job, which run at the same time where they can:

- `checks` runs `scripts/ci-build`, the same script as the Cloudflare builds.
- `lighthouse (page N)` tests one page of `lighthouserc.json`. Lighthouse takes most of the time, so each page has a
  job of its own.
- `site` passes only if all the others passed. It is the status check that the ruleset for `main` requires, so keep
  its name.

html-proofer is not in the Gemfile (GitHub Pages doesn't need it); `scripts/ci-build` installs it if it is missing. To
run it by itself on a production build:

```bash
gem install html-proofer -v '~> 5.0' --no-document
htmlproofer _site --disable-external --checks Links,Images,Scripts,OpenGraph,Favicon \
  --swap-urls '^https\://scitekno\.com\.br/:/'
```

Lighthouse CI reads `lighthouserc.json` and tests the static build in `_site`. It needs Chrome or Chromium, which
the devcontainer doesn't include: point `CHROME_PATH` at one, or rely on the CI run.

```bash
npx --yes @lhci/cli@0.16.1 autorun
```

Reports are written to `.lighthouseci/` (git-ignored); in CI they are attached to the run as artifacts, one per page
(`lighthouse-reports-N`). To test another page, add its URL to `lighthouserc.json` and one more number to
`matrix.page` in `checks.yml`; the jobs fail if the two don't match.

`.github/workflows/links-weekly.yml` checks the external links every Monday. It never runs on pull requests. It skips
the footer's LinkedIn and X links, because both sites refuse automated requests: check those two by hand if an address
changes.

The checks block merges: the "Protect main" ruleset in the GitHub settings requires the `site` status check to pass on
a branch that is up to date with `main`.

## Parallel work in worktrees

`scripts/wt` builds independent changes side by side, each in its own git worktree on a `wt/<slug>` branch from
`main`, with its own preview server on ports 4001–4019. `scripts/wt list` shows them, and `scripts/wt pr` pushes a
branch and opens its pull request into `main`; run `scripts/wt` without arguments for all commands. The workflow is
described in `.clinerules` under "Parallel work in worktrees".

## Adding or updating a timelapse

The images and the player come from the image pipeline in a content branch (`timelapses/<date>`). The site adds the
item to `_data/timelapses.yml`, its title and description in both languages and the generated detail pages; an
update of the images alone is a merge of the content branch. See
[`.devcontainer/README.md`](.devcontainer/README.md#timelapses) for the steps.

Each timelapse page has its own link-preview (share) image, `assets/images/timelapses/<slug>.jpg` (`<slug>.pt-BR.jpg`
in Portuguese): the timelapse's poster, name and camera on `scripts/share-image-template.png`, 1200x630. The steps
above make them without extra work: `scripts/generate-timelapse-pages` makes the images of a new timelapse, and
`scripts/wt pr` makes them again when an update has changed the poster or the title. All other pages use the default
share images in `_config.yml`.

## Brand

Colors, fonts, radius and the logo come from the scitekno brand kit, which is kept in its own private repository.
The kit's `tokens/brand.json` is the single source; the kit generates its Sass tokens from it. This repository keeps
a copy of only the files the site uses:

| Kit file | Copy in this repository |
| --- | --- |
| `web/_tokens.scss`, `web/_fonts.scss` | `_sass/scitekno/` (with a two-line header naming the kit version) |
| `web/fonts/*.woff2`, `fonts/OFL-*.txt` | `assets/fonts/` |
| `logo/scitekno-logo-dark-bg.svg`, `scitekno-mark-dark-bg.svg`, `scitekno-app-icon.svg` | `assets/images/brand/` |
| `logo/png/logo-light-bg.png`, `app-icon-192.png`, `app-icon-512.png` | `assets/images/brand/` |
| `logo/png/favicon.ico`, `apple-touch-icon-180.png` | `favicon.ico`, `apple-touch-icon.png` |

Never edit the copies. To change the brand:

1. Change the kit (colors and fonts in `tokens/brand.json`) and merge it there.
2. Copy the change here from a checkout of the kit, on a branch: `scripts/sync-brand <kit checkout>`.
   `scripts/sync-brand <kit checkout> --check` only lists the files that differ.
3. Build and run the checks above, and look at the pages. The share images (`assets/images/og-default*.png` and
   `scripts/share-image-template.png`) are made for the site, not copied: if the logo changes, make them again, then
   run `ruby scripts/make-share-images --force` for the timelapses' images.

The components use the tokens through the `--em-*` palette that each section's surface class sets
(`em-surface--ink|ink2|white|paper|teal` in `assets/css/main.scss`).
