# Contributing

This is how we work on the UPAVP portal. It is deliberately small: two or three developers, one `main` branch, short-lived
branches, pull requests, and a pipeline that does the boring checks for us.

## 1. The workflow

```
main  ●────●────────●─────────●──►   always deployable, protected
            \      /           \
 feature/x   ●──●──●             \
                                  hotfix/y ●──●
```

1. **Sync:** `git switch main && git pull`.
2. **Branch:** `git switch -c feature/short-description` (`fix/...`, `docs/...`, `chore/...`).
3. **Work in small commits** and run `npm run lint && npm test` before pushing.
4. **Push and open a pull request** into `main`. Fill in the template. Draft PRs are fine for early feedback.
5. **CI runs automatically.** Fix anything red. (CI = lint, unit tests, build, Python tests, shell/nginx/workflow checks, secret + dependency scan.)
6. **A teammate reviews** (see below) and approves.
7. **Squash-merge.** The merge to `main` triggers **CD**, which deploys the artifact CI just built to pre-production and smoke-tests it.
8. **Watch the deployment** (Actions tab). If it is bad: Actions -> CD -> *Run workflow* -> `rollback`.

**Rules**
* No direct pushes to `main`. No force-pushes. No editing files on the server.
* One pull request = one purpose. Keep them reviewable (aim for under ~400 changed lines).
* A hot-fix follows the same path (branch -> PR -> merge); it is just reviewed first.

### Never start from an old copy (read this if you are new to git)

Code that is sent around as a zip is a **snapshot**: it does not follow the repository. If you edit a snapshot and send it back,
the work is based on old code and has to be merged by hand (this already happened once: the dashboard zip of November 2026 was based on
the 29 October code, so it still had old layer names and lacked later fixes).

Do this **every time before you start working**:

```bash
git switch main          # go to the main branch
git pull                 # download everything new from GitHub
git switch -c feature/short-description    # your own branch, started from the newest code
```

Then work, `git add` + `git commit`, `git push`, and open a pull request. If you are unsure, run `git status` and `git log --oneline -5`
and ask before changing anything. Never send the project as a zip; push your branch instead (it keeps your name on your work).

## 2. Commit messages (Conventional Commits)

`type(scope): what changed` - present tense, under ~72 characters.

```
feat(dashboard): add landuse class filter
fix(login): stop sign-in when no users are configured
docs: explain rollback
chore(ci): pin nginx image to 1.18
```
Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`, `perf`. This makes the history readable and release notes easy.

## 3. What a good change contains

* **Tests for logic.** Put pure logic in plain modules (no React/OpenLayers) so it is easy to test - see `apps/dashboard/src/config/layoutFields.test.js`.
* **Database column names live in one file.** The dashboard reads columns of the Vrindavan layout table; they are listed in `apps/dashboard/src/config/layoutFields.js`. If a column is renamed in the database, change that file and the SLD styles together.
* **No secrets.** Not in code, not in `.env` files that are committed, not in screenshots. Use GitHub secrets / a password manager.
  CI scans for secrets, but prevention is better than detection.
* **Database / GeoServer changes** are files in `db/` or `geoserver/`, reviewed like code.
* **Docs** updated when behaviour or deployment changes.

## 4. Reviewing (the other person's checklist)

- Does it do what the description says? Run it if it is UI.
- Are the tests meaningful (would they fail if the logic was wrong)?
- Anything risky: SQL/CQL built from user input (must be quoted), new dependencies, changes to `infra/`, `db/`, `.github/`?
- Is it understandable in six months?
Be kind and specific; approve when it is good enough, not perfect.

## 5. Local setup

See the README quick start. What a developer needs to configure:

| What | Local setting | Where it comes from |
|---|---|---|
| Dashboard map data (GeoServer) | **Nothing to configure.** `npm run dev:dashboard` proxies `/geoserver` to the pre-production portal (`http://27.100.38.131:8070`), whose nginx serves the **dedicated GeoServer** through a read-only proxy (WMS/WFS/OWS). Override with `VITE_DEV_GEOSERVER_TARGET` in `apps/dashboard/.env.local` (see `apps/dashboard/.env.example`). | Do **not** point it at the shared GeoServer `162.245.218.6`: it is busy with another portal and no longer receives our layers. |
| `VITE_GEOSERVER_WMS_URL` | `/geoserver/wms` (the default; keep it) | `apps/dashboard/.env.example` |
| Login sign-in | Nothing to configure: `npm run dev:login` checks against the pre-production portal ([docs/login.md](docs/login.md)) | Your own user ID, created by an administrator. |
| Database | **The dashboard does not talk to the database**, so day-to-day front-end work needs no DB settings. For pgAdmin / QGIS / `db/migrate.sh`: host `27.100.38.132`, database `upavp_geo`, port `5432`, role `upavp_geo_dev` (PgBouncer on `6432` has one alias per role - ask the project owner). | Password from the team password manager, never from the repo. Use `upavp_geo` as the pgAdmin maintenance database. |
| Publishing layers / editing styles in GeoServer | Dedicated GeoServer only: `ssh -L 8081:127.0.0.1:8081 db-primary`, then http://localhost:8081/geoserver/web/ | Admin password: the GeoServer owner (root-only file on db-primary). Changes on the shared GeoServer no longer reach the portal. |

Useful extras:

```bash
npm run test --workspace @upavp/dashboard -- --watch     # tests re-run as you type
bash infra/deploy/smoke-test.sh http://27.100.38.131:8070   # check the live pre-production site
```

## 6. Releases and environments

| Environment | How it gets code | Who triggers |
|---|---|---|
| local | `npm run dev:*` | you |
| pre-production (27.100.38.131:8070) | CD on merge to `main` | automatic |
| production | *not set up yet* - will reuse the same artifact with a manual approval | - |

Each deployment is an immutable folder `releases/<time>-<commit>`; `revision.json` on the site shows which commit is live
(`http://27.100.38.131:8070/revision.json`).
