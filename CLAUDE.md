# CLAUDE.md

Project rules are shared with Cline and Kilo and apply here too:

@.clinerules/jekyll-github-pages.md

## Claude Code notes

- Before finishing: `rm -rf _site && JEKYLL_ENV=production bundle exec jekyll build` (no warnings besides the
  Faraday notice), `ruby scripts/check-locales`, `ruby scripts/lint-markdown`. CI (`.github/workflows/checks.yml`)
  runs these plus html-proofer and Lighthouse CI (one job per page) on every pull request; see "CI checks" in
  `README.md`.
- In the main checkout, check `ps aux | grep jekyll` before serving and reuse port 4000 if a server is running.
  In a worktree, use `scripts/wt serve|restart|stop|log`, never the port-4000 server.
- Changes go in worktrees: `scripts/wt new <slug>`, one `wt/<slug>` branch each from `main`, pushed with a pull
  request by `scripts/wt pr <slug>` and merged on GitHub by the owner.
- GitHub Pages publishes `.md` files without front matter (jekyll-optional-front-matter): add new repo docs to
  `exclude:` in `_config.yml`.
- `main` deploys to production through the native GitHub Pages build, so work on a branch. Cloudflare builds a preview
  for each push to a branch, and nothing for `main` (`wrangler.jsonc`; the build settings live in the Cloudflare
  dashboard, see "Deploys and previews" in `README.md`).
