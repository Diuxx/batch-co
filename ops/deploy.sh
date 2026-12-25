#!/usr/bin/env bash
set -euo pipefail

# Usage and prerequisites: docs/DOC.md#deployment
USAGE="Usage: bash ops/deploy.sh [--release] [--nginx] [--ssl] [--domain=example.com] [--email=me@example.com]"
PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="batch-co"
DOMAIN="${DOMAIN:-batch-co.nicolabz.dev}"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"
OUTPUT_DIR="$PROJECT_DIR/dist"
SITE_ROOT="/var/www/$APP_NAME"
NGINX_AVAILABLE="/etc/nginx/sites-available/$APP_NAME"
NGINX_ENABLED="/etc/nginx/sites-enabled/$APP_NAME"

NEXT_LINK=""
CONFIGURE_NGINX=0
NEW_RELEASE=0
REQUEST_SSL=0

fail() {
  echo "$1" >&2
  exit 1
}

for arg in "$@"; do
  case "$arg" in
    --nginx) CONFIGURE_NGINX=1 ;;
    --release) NEW_RELEASE=1 ;;
    --ssl) REQUEST_SSL=1; CONFIGURE_NGINX=1 ;;
    --domain=*) DOMAIN="${arg#--domain=}" ;;
    --email=*) CERTBOT_EMAIL="${arg#--email=}" ;;
    *) fail "Unknown option: $arg. $USAGE" ;;
  esac
done

# The deployment user owns the site directory: use sudo only when it does not.
site() {
  if [ -w "$SITE_ROOT" ]; then "$@"; else sudo "$@"; fi
}

cleanup() {
  [ -z "$NEXT_LINK" ] || site rm -f -- "$NEXT_LINK"
}
trap cleanup EXIT

check_requirements() {
  command -v npm >/dev/null || fail "npm is required."
  command -v rsync >/dev/null || fail "rsync is required."
  node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' \
    || fail "Node.js 22 or newer is required (found $(node --version))."
  # /usr/sbin is missing from a regular user's PATH: look commands up through sudo.
  if [ "$CONFIGURE_NGINX" = "1" ]; then
    sudo sh -c 'command -v nginx' >/dev/null || fail "nginx is required."
  fi
  if [ "$REQUEST_SSL" = "1" ]; then
    sudo sh -c 'command -v certbot' >/dev/null \
      || fail "certbot is required (sudo apt install certbot python3-certbot-nginx)."
  fi
}

build_site() {
  echo "Installing dependencies..."
  npm ci --ignore-scripts
  echo "Testing and building..."
  rm -rf -- "$OUTPUT_DIR"
  npm run check
  [ -f "$OUTPUT_DIR/index.html" ] || fail "$OUTPUT_DIR/index.html is missing after the build."
}

copy_site() {
  # Delayed updates keep the service worker from caching a mix of two builds.
  site rsync -r --delete --delay-updates --chmod=D755,F644 "$OUTPUT_DIR/" "$1/"
}

publish_files() {
  if [ ! -d "$SITE_ROOT" ]; then
    echo "Creating $SITE_ROOT (sudo required once)..."
    sudo install -d -m 755 -o "$(id -un)" -g "$(id -gn)" "$SITE_ROOT"
  fi

  local current_dir
  current_dir="$(site readlink -e -- "$SITE_ROOT/current" || true)"
  if [ "$NEW_RELEASE" != "1" ] && [ -n "$current_dir" ]; then
    RELEASE_DIR="$current_dir"
    echo "Updating the current release $RELEASE_DIR..."
    copy_site "$RELEASE_DIR"
    return
  fi

  RELEASE_DIR="$SITE_ROOT/releases/$(date -u +%Y%m%dT%H%M%SZ)-$$"
  echo "Preparing release $RELEASE_DIR..."
  site install -d -m 755 "$SITE_ROOT/releases" "$RELEASE_DIR"
  copy_site "$RELEASE_DIR"
  NEXT_LINK="$SITE_ROOT/current.next.$$"
}

write_nginx_config() {
  if sudo test -e "$NGINX_AVAILABLE"; then
    if sudo grep -qF "server_name $DOMAIN;" "$NGINX_AVAILABLE" && sudo grep -q "ssl_certificate" "$NGINX_AVAILABLE"; then
      # Rewriting the file would remove the HTTPS block added by certbot.
      echo "Existing HTTPS Nginx configuration kept for $DOMAIN."
      return
    fi
    sudo cp -- "$NGINX_AVAILABLE" "$NGINX_AVAILABLE.bak.$(date -u +%Y%m%dT%H%M%SZ)"
    echo "Existing Nginx configuration backed up (.bak)."
  fi

  # Certbot (--nginx) adds the port 443 block and the HTTPS redirect afterwards.
  # File names are not hashed, so browsers must revalidate them (no-cache).
  sudo tee "$NGINX_AVAILABLE" >/dev/null <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    root $SITE_ROOT/current;
    index index.html;

    gzip on;
    gzip_types text/css application/javascript text/javascript application/json;

    add_header Cache-Control "no-cache" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    location / {
        try_files \$uri \$uri/ =404;
    }
}
EOF
  sudo chmod 644 "$NGINX_AVAILABLE"
}

configure_nginx() {
  echo "Configuring Nginx for $DOMAIN..."
  write_nginx_config
  if [ ! -e "$NGINX_ENABLED" ] && [ ! -L "$NGINX_ENABLED" ]; then
    sudo ln -s "$NGINX_AVAILABLE" "$NGINX_ENABLED"
  elif [ "$(sudo readlink "$NGINX_ENABLED")" != "$NGINX_AVAILABLE" ]; then
    fail "$NGINX_ENABLED already exists and does not point to $NGINX_AVAILABLE."
  fi
  sudo nginx -t
}

activate_release() {
  [ -n "$NEXT_LINK" ] || return 0
  echo "Activating the new release..."
  site ln -s "$RELEASE_DIR" "$NEXT_LINK"
  site mv -Tf "$NEXT_LINK" "$SITE_ROOT/current"
  NEXT_LINK=""
}

request_certificate() {
  echo "Requesting the SSL certificate for $DOMAIN..."
  local options=(--nginx -d "$DOMAIN" --redirect --keep-until-expiring)
  if [ -n "$CERTBOT_EMAIL" ]; then
    options+=(--non-interactive --agree-tos -m "$CERTBOT_EMAIL")
  fi
  sudo certbot "${options[@]}"
}

cd "$PROJECT_DIR"
check_requirements
build_site
publish_files
[ "$CONFIGURE_NGINX" != "1" ] || configure_nginx
activate_release
[ "$CONFIGURE_NGINX" != "1" ] || sudo systemctl reload nginx
[ "$REQUEST_SSL" != "1" ] || request_certificate
echo "Deployed release: $RELEASE_DIR"
