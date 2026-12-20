#!/usr/bin/env bash
# Deploy the static frontend to Alibaba Cloud Linux (nginx on port 8080).
# Run as root (or with sudo): sudo bash deploy.sh [path-to-yamanote-dist.tar.gz]
set -euo pipefail

PORT=8081
DIST_DIR=/var/www/yamanote
TARBALL="${1:-/tmp/yamanote-dist.tar.gz}"

if [ ! -f "$TARBALL" ]; then
  echo "ERROR: tarball not found: $TARBALL"
  exit 1
fi

if command -v dnf >/dev/null 2>&1; then
  dnf install -y nginx tar
elif command -v yum >/dev/null 2>&1; then
  yum install -y nginx tar
else
  echo "ERROR: neither dnf nor yum found"
  exit 1
fi

mkdir -p "$DIST_DIR"
tar -xzf "$TARBALL" -C "$DIST_DIR"
chown -R nginx:nginx "$DIST_DIR" 2>/dev/null || true
chmod -R a+rX "$DIST_DIR"

cp -f /etc/nginx/nginx.conf "/etc/nginx/nginx.conf.bak.$(date +%Y%m%d%H%M%S)" 2>/dev/null || true
rm -f /etc/nginx/conf.d/default.conf
install -m 0644 "$(dirname "$0")/nginx-yamanote.conf" /etc/nginx/conf.d/yamanote.conf

# Allow nginx to bind 8080 and read files under /var/www when SELinux is enforcing.
if command -v getenforce >/dev/null 2>&1 && [ "$(getenforce)" = "Enforcing" ]; then
  setsebool -P httpd_can_network_connect 1 2>/dev/null || true
  semanage port -a -t http_port_t -p tcp "$PORT" 2>/dev/null || semanage port -m -t http_port_t -p tcp "$PORT" 2>/dev/null || true
  restorecon -R "$DIST_DIR" 2>/dev/null || true
fi

nginx -t
systemctl enable nginx
systemctl restart nginx

if command -v firewall-cmd >/dev/null 2>&1 && systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-port=${PORT}/tcp >/dev/null 2>&1 || true
  firewall-cmd --reload >/dev/null 2>&1 || true
fi

echo "Deployed to http://<server-ip>:${PORT}/"
echo "Remember to allow TCP ${PORT} in the Alibaba Cloud security group."
