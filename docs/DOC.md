# Batch & Co documentation

## Deployment

The server needs Nginx, Certbot with its Nginx plugin, `sudo` and Node.js 22 or newer.
Batch & Co itself is static files: nothing runs after the deployment.

Before the first deployment:

1. Point the DNS record of `batch.nicolabz.dev` to the server, with ports 80 and 443 open.
2. For Google and Drive, declare the `batch` application with the exact origin `https://batch.nicolabz.dev` in Nicolabz
   Identity, at https://auth.nicolabz.dev/admin/applications. Changes apply immediately.

HTTPS is required for the service worker, installation and Google sign-in.

Then, from a clone of the repository on the server:

```bash
bash ops/deploy.sh --ssl --email=you@example.org
bash ops/check.sh
```

| Command | Purpose |
| --- | --- |
| `bash ops/deploy.sh` | Test, build and publish a new release; no `sudo` after the first run |
| `bash ops/deploy.sh --nginx` | Also reinstall the headers after a change in `ops/nginx/` |
| `bash ops/deploy.sh --rollback` | Return to the previous release |
| `bash ops/check.sh` | Check pages, headers, HTTPS and the Identity declaration, without changing anything |
| `bash ops/clean.sh` | Remove Batch & Co from the server after a confirmation; `--dry-run` only shows the plan |

Pass `--domain=` to `deploy.sh`, or an address to `check.sh`, for another domain. Releases are in
`/var/www/batch-co/releases`; the last five are kept and older ones are deleted. A failed build or test leaves the site
unchanged, and an Nginx configuration that fails its test is restored. Once Certbot has added HTTPS, the script keeps
`/etc/nginx/sites-available/batch-co` and replaces only `/etc/nginx/snippets/batch-co-headers.conf`.

A site first deployed before `ops/nginx/` existed keeps its headers inside the Nginx site file, so `--nginx` does not change
them. The values are the same. To move it to the separate file, clean and deploy again as for a domain change.

`--release` is still accepted but no longer needed: every deployment creates a release.

### Remove or change the domain

`ops/clean.sh` removes the Nginx site, its headers file, `/var/www/batch-co` and the certificate named in the site
configuration. It keeps a certificate that covers other names or that another site uses. It refuses to touch a
configuration that does not serve `/var/www/batch-co`, and restores the site if Nginx rejects the result. Other sites,
Nicolabz Identity, the clone and the data of each device are left alone.

Running `deploy.sh` with another `--domain=` is not enough once HTTPS is set up, because it keeps the existing Nginx site.
To change the domain:

1. On every device, synchronize or export the data: the new address starts with empty storage.
2. Point the DNS record of the new domain to the server, and add its origin to `batch` in Nicolabz Identity.
3. On the server:

   ```bash
   bash ops/clean.sh
   bash ops/deploy.sh --ssl --domain=new.example.org --email=you@example.org
   bash ops/check.sh https://new.example.org
   ```

4. On every device, open the new address and get the data back from Google Drive or from the export.

The site is offline between the two commands. Let's Encrypt limits how many certificates one domain can get per week, so
avoid repeating this for the same domain.

## Animated background

The pages show a scene behind their content: the season, or an event for a few days. The scenes and dates come from Cortex.

- **Setting.** **Paramètres → Fond animé**: **Désactivé**, **Saisons**, or **Saisons et fêtes** (default). It is stored in the browser, so each device has its own. **Voir l’aperçu** shows any scene until the next page.
- **Load.** Scenes are drawn at 30 images per second at most, and stop when the tab is hidden. With reduced motion set on the device, the scene is a still image.
- **Dates.** Lunar New Year, Eid, Holi and Diwali come from a table that ends in 2031. Add the next years to `MOVABLE_EVENTS` in [calendar.js](../src/ui/background/calendar.js). A test fails when no future year is left. Without a known date, the season stays.
