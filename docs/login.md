# Sign-in

Users are stored in the database; the server checks passwords and keeps the session. The browser holds only a cookie.

## How it works
1. The login page sends user ID + password to `POST /AwasVikas/api/auth/login`.
2. The API (`apps/server/src/auth`) compares the password with the scrypt hash in `auth.users`.
3. On success it stores a session in `auth.sessions` (only a SHA-256 of the cookie value) and sets the cookie
   `upavp_session` (HttpOnly, Secure, SameSite=Lax, only for `/AwasVikas/`).
4. Before serving the dashboard, the data API or a map tile, nginx asks `/api/auth/check` (`auth_request`). No valid session:
   the dashboard redirects to the login page, data and maps answer 401.

Open without sign-in: the login page, static assets (program files, no data), `/AwasVikas/revision.json`, `/AwasVikas/api/health`.

| Rule | Value |
|---|---|
| Session ends | 10 hours after sign-in, 2 hours without use, browser closed, or Sign out |
| Account lock | 5 wrong passwords: 15 minutes |
| Rate limit | 10 sign-in attempts per minute per network address (burst 10) |
| Disabling a user | takes effect within 30 seconds |
| API stopped | everything protected answers 500 (closed, never open) |

## Manage users (administrator)
Run on a computer that can `ssh db-primary`. Passwords are typed hidden and only the hash is sent.
```bash
node infra/server/portal-user.mjs list
node infra/server/portal-user.mjs add r.sharma officer "R. Sharma"
node infra/server/portal-user.mjs passwd admin
node infra/server/portal-user.mjs disable r.sharma
node infra/server/portal-user.mjs events            # recent sign-in attempts
```
Give every person their own user ID; do not share accounts.

## Database
Tables are created by `db/setup/007_portal_login.sql` (`db/migrate.sh apply`). The API's database login (`upavp_geo_api`)
cannot create users or change passwords or roles. GeoServer has no access to schema `auth`.

## Local development
* Maps: sign in once with `npm run dev:login`; the cookie for `localhost` is also sent by the dashboard dev server.
* Search/chart API on your PC: set `AUTH_DISABLED=true` in `apps/server/.env` (ignored with the server's database login).
  Village and gata search also needs the `GEOSERVER_WFS_URL` from `.env.example` and your sign-in from the step above:
  the local API passes your session to the portal. No GeoServer password is needed.

## Public address and HTTPS
Users open **https://27.100.38.133/AwasVikas/**. Load balancer 2 ends HTTPS (its certificate renews automatically with
Certbot) and forwards `/AwasVikas/` to port 8070 on pre-production. Anyone else calling port 8070 directly is sent to the
HTTPS address.

| Where | Setting |
|---|---|
| Load balancer 2 | `infra/loadbalancer/` (two files, plus one `include` line in the 443 server block); installed by an administrator |
| Pre-production | `COOKIE_SECURE=true` in `/etc/upavp/api.env` (restart `upavp-api` after a change) |
| GitHub | variable `PUBLIC_URL=https://27.100.38.133` |

To undo the load balancer part: remove the `include /etc/nginx/snippets/upavp.conf;` line, delete
`sites-enabled/upavp.conf`, run `nginx -t` and reload.
