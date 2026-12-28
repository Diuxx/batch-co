# Batch & Co documentation

## Deployment

`ops/deploy.sh` runs on the server, from a clone of this repository. It installs
dependencies, tests, builds, and publishes the static site under
`/var/www/batch-co`.

### Prerequisites

- Node.js 22 or newer, npm and rsync
- Nginx with the Debian/Ubuntu `sites-available` and `sites-enabled` layout
- certbot with its Nginx plugin, for HTTPS
- A user allowed to run `sudo`
- DNS for the domain pointing to the server, with ports 80 and 443 open

### First deployment

```bash
bash ops/deploy.sh --domain=batch.nicolabz.dev --email=me@example.com --ssl
```

This configures Nginx and requests a certificate. HTTPS is required for the
service worker, installation and Google sign-in.

For Google and Drive, declare the `batch` application with the exact origin
`https://batch.nicolabz.dev` in the identity service, at
https://auth.nicolabz.dev/admin/applications. Changes apply immediately.
`CLIENT_APPS_JSON` is only imported once, when that service creates its database.

### Updates

```bash
git pull
bash ops/deploy.sh
```

| Option | Effect |
| --- | --- |
| none | Update the current release in place |
| `--release` | Create a new release and switch the `current` link to it |
| `--nginx` | Configure Nginx without requesting a certificate |
| `--ssl` | Configure Nginx and request a certificate |
| `--domain=` | Domain, default `batch.nicolabz.dev` (or `DOMAIN`) |
| `--email=` | Certbot email (or `CERTBOT_EMAIL`); without it, certbot may prompt |

An existing HTTPS configuration for the same domain is preserved. Any other
existing `batch-co` Nginx configuration is backed up before being replaced.

### Rollback

Only deployments made with `--release` keep the previous version. Old releases
are not deleted automatically.

```bash
ls /var/www/batch-co/releases
ln -sfn /var/www/batch-co/releases/<release> /var/www/batch-co/current
```

### Checks

```bash
curl -I https://batch.nicolabz.dev/
sudo certbot renew --dry-run
```

## Animated background

The pages show a scene behind their content: the season, or an event for a few days. The scenes and dates come from Cortex.

- **Setting.** **Paramètres → Fond animé**: **Désactivé**, **Saisons**, or **Saisons et fêtes** (default). It is stored in the browser, so each device has its own. **Voir l’aperçu** shows any scene until the next page.
- **Load.** Scenes are drawn at 30 images per second at most, and stop when the tab is hidden. With reduced motion set on the device, the scene is a still image.
- **Dates.** Lunar New Year, Eid, Holi and Diwali come from a table that ends in 2031. Add the next years to `MOVABLE_EVENTS` in [calendar.js](../src/ui/background/calendar.js). A test fails when no future year is left. Without a known date, the season stays.
