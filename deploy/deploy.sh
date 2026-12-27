#!/usr/bin/env bash
# 在项目根目录执行：bash deploy/deploy.sh
# 需要：pnpm、node >= 20、sudo 权限、可用的 nginx 与 systemd
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/aiclassroom}"
SERVICE="${SERVICE:-aiclassroom}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3000/api/health}"

echo "==> 1/4 安装依赖并构建"
pnpm install --frozen-lockfile
pnpm build

echo "==> 2/4 同步 standalone 产物到 ${APP_DIR}"
sudo mkdir -p "${APP_DIR}"
sudo rsync -a --delete .next/standalone/ "${APP_DIR}/"
sudo chown -R aiclassroom:aiclassroom "${APP_DIR}"

echo "==> 3/4 重启服务"
sudo systemctl daemon-reload
sudo systemctl restart "${SERVICE}"

echo "==> 4/4 健康检查 ${HEALTH_URL}"
for _ in $(seq 1 20); do
  if curl -fsS "${HEALTH_URL}" >/dev/null; then
    echo "部署完成，健康检查通过。"
    exit 0
  fi
  sleep 1
done

echo "健康检查失败，请查看：sudo journalctl -u ${SERVICE} -n 100 --no-pager" >&2
exit 1
