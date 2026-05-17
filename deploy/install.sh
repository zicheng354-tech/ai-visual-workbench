#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/ai-visual-workbench}"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo ">>> 安装到 ${APP_DIR}"
sudo mkdir -p "${APP_DIR}"
sudo rsync -a --delete \
  --exclude node_modules \
  --exclude data \
  --exclude .env \
  "${REPO_DIR}/" "${APP_DIR}/"

cd "${APP_DIR}"
npm ci
APP_BASE_PATH=/token/ npm run build

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "请编辑 ${APP_DIR}/.env 填入 OPENAI_API_KEY 后重启服务"
fi

sudo cp deploy/codex-workbench.service /etc/systemd/system/codex-workbench.service
sudo sed -i "s|/opt/ai-visual-workbench|${APP_DIR}|g" /etc/systemd/system/codex-workbench.service
sudo systemctl daemon-reload
sudo systemctl enable codex-workbench
sudo systemctl restart codex-workbench

echo ">>> 完成。请配置 Nginx: deploy/nginx-dabanzi.conf"
echo ">>> 访问 https://dabanzi.ai/token/"
