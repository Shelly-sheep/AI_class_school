# AIClassRoom 部署文档

> 目标：在 Linux 服务器上用 **Node standalone + nginx 反向代理** 跑通生产环境；文末给出 Vercel 方案。
> 本文命令在 Ubuntu 22.04 / Node 20+ / pnpm 10+ 环境验证；本地已用 `node .next/standalone/server.js` 实跑并通过 `/api/health` 检查。

---

## 1. 部署架构

```
浏览器
  │ HTTPS 443
  ▼
nginx（TLS、gzip、静态缓存、反向代理）
  │ http://127.0.0.1:3000
  ▼
systemd → node /opt/aiclassroom/server.js（Next.js standalone）
  │
  ├── /api/* → LLM 供应商 / TTS 供应商
  └── 浏览器端 Dexie（IndexedDB）保存课堂数据
```

说明：
- 课堂数据与用量记录只存在**用户当前浏览器**的 IndexedDB，服务器不保存课堂内容或用量明细。
- API Key 可放服务端环境变量，也可由用户在设置面板临时填写（仅存本机浏览器）。
- 构建产物为 `.next/standalone`，运行时不安装 `node_modules`。

---

## 2. 服务器准备

```bash
# Node.js 20+（示例使用 nvm）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 20 && nvm use 20

# pnpm
corepack enable
corepack prepare pnpm@latest --activate

# nginx
sudo apt update && sudo apt install -y nginx rsync curl
```

创建运行用户：

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin aiclassroom
```

---

## 3. 拉取代码与配置环境变量

```bash
sudo mkdir -p /srv/aiclassroom-src
sudo chown "$USER":"$USER" /srv/aiclassroom-src
git clone <你的仓库地址> /srv/aiclassroom-src
cd /srv/aiclassroom-src

cp .env.example .env.local
```

至少填写一个供应商 Key（以 DeepSeek 为例）：

```dotenv
DEEPSEEK_API_KEY=sk-xxxx
DEFAULT_MODEL_ID=deepseek/deepseek-chat
```

运行时环境文件（systemd 读取，权限 600）：

```bash
sudo tee /etc/aiclassroom.env >/dev/null <<'EOF'
DEEPSEEK_API_KEY=sk-xxxx
DEFAULT_MODEL_ID=deepseek/deepseek-chat
# 可选：OpenAI TTS
# OPENAI_API_KEY=sk-xxxx
# 可选：本地 IndexTTS
# INDEXTTS_BASE_URL=http://127.0.0.1:7860
EOF
sudo chmod 600 /etc/aiclassroom.env
sudo chown root:root /etc/aiclassroom.env
```

> 本地开发的 `.env.local` 不会被打包进 standalone；生产请通过 `/etc/aiclassroom.env` 注入。
> 若同时存在 `.env` 或 `.env.production`，它们会被复制进 standalone 作为默认值，**不要**把密钥写进这两个文件。

---

## 4. 构建与首次部署

```bash
cd /srv/aiclassroom-src
pnpm install --frozen-lockfile
pnpm build
```

`pnpm build` 会自动执行 `postbuild`，把 `public/` 与 `.next/static/` 复制进 `.next/standalone/`。产物结构：

```
.next/standalone/
  server.js
  package.json
  .next/static/
  public/
```

同步到运行目录：

```bash
sudo mkdir -p /opt/aiclassroom
sudo rsync -a --delete .next/standalone/ /opt/aiclassroom/
sudo chown -R aiclassroom:aiclassroom /opt/aiclassroom
```

安装 systemd 服务：

```bash
sudo cp deploy/aiclassroom.service /etc/systemd/system/aiclassroom.service
sudo systemctl daemon-reload
sudo systemctl enable --now aiclassroom
sudo systemctl status aiclassroom --no-pager
```

本机验证：

```bash
curl -fsS http://127.0.0.1:3000/api/health
curl -I http://127.0.0.1:3000/
```

预期健康检查返回：

```json
{"ok":true,"data":{"status":"ok","uptimeSeconds":1,"timestamp":"..."}}
```

后续发布可直接执行：

```bash
cd /srv/aiclassroom-src && bash deploy/deploy.sh
```

---

## 5. 配置 nginx

```bash
sudo cp deploy/nginx.conf /etc/nginx/conf.d/aiclassroom.conf
sudo nginx -t
sudo systemctl reload nginx
```

- 把 `example.com` 替换为真实域名或服务器 IP。
- 默认配置是 HTTP 起步版，不依赖证书文件，复制后即可 `nginx -t` 通过。
- 域名解析完成后申请证书，certbot 会自动改写配置并加上 443 与跳转：

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d example.com
```

- 没有域名时直接用 `http://服务器IP/` 验证，跳过 certbot。

防火墙只放行 80/443，3000 端口不要对外暴露：

```bash
sudo ufw allow 'Nginx Full'
sudo ufw deny 3000
```

---

## 6. Vercel 方案（备选）

1. 仓库导入 Vercel，Framework 自动识别 Next.js。
2. 在 Project Settings → Environment Variables 配置 `DEEPSEEK_API_KEY`、`DEFAULT_MODEL_ID` 等。
3. Build Command 使用 `pnpm build`，无需 standalone 与 nginx。
4. 部署完成后访问 `/api/health` 验证。

> Vercel 的函数超时可能短于本地 nginx 配置；生成章节较多时优先选择 Node 服务器方案。
> 课堂数据仍在用户浏览器，换设备/换浏览器不会同步。

---

## 7. 上线检查清单

```bash
# 服务状态
sudo systemctl status aiclassroom --no-pager
sudo journalctl -u aiclassroom -n 100 --no-pager

# 健康检查
curl -fsS https://example.com/api/health

# 安全响应头
curl -I https://example.com/ | grep -Ei 'x-frame|x-content|referrer|permissions'

# 首页与课堂路由
curl -s -o /dev/null -w '%{http_code}\n' https://example.com/
curl -s -o /dev/null -w '%{http_code}\n' https://example.com/generate
```

浏览器核心流程：
1. 打开首页 → 输入主题 → 生成课堂。
2. 进入课堂 → 播放 Slide / Whiteboard / Quiz。
3. 白板结束后自动讨论，提问可暂停/继续。
4. 暗色模式与 375 / 768 / 1280 宽度下布局可用。

---

## 8. 回滚

```bash
sudo systemctl stop aiclassroom
sudo rsync -a --delete /opt/aiclassroom-backup/ /opt/aiclassroom/
sudo systemctl start aiclassroom
```

建议每次发布前备份：

```bash
sudo rsync -a --delete /opt/aiclassroom/ /opt/aiclassroom-backup/
```

---

## 9. 常见问题

| 现象 | 排查 |
|---|---|
| 502 Bad Gateway | `systemctl status aiclassroom`；确认 3000 端口监听、`/etc/aiclassroom.env` 路径正确 |
| 首页 404 / 静态资源 404 | 未执行 `postbuild` 或未同步 `public`、`.next/static`；重新 `pnpm build` 后完整 rsync |
| 生成时报 `MISSING_API_KEY` | 服务端环境文件未注入，或用户在设置面板未填 Key |
| 生成报 402 / 429 | 供应商额度或频率限制；课堂会降级继续，稍后重试 |
| 语音无声音 | 浏览器阻止自动播放或 TTS Key 无效；系统会自动降级为字幕节奏并提示 |
| 换浏览器后课堂丢失 | 课堂存在 IndexedDB，属预期行为；可在原浏览器继续访问 |
| 构建内存不足 | `NODE_OPTIONS=--max-old-space-size=4096 pnpm build` |

---

## 10. 安全说明

- 不在日志、响应体、URL 中输出 API Key。
- `.env.local`、`.env`、`.env.production` 均不入库；生产密钥只通过环境变量注入。
- API Key 由用户在设置面板填写时，仅保存在该浏览器的 localStorage。
- Next.js 已关闭 `X-Powered-By` 并下发 `X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`。
