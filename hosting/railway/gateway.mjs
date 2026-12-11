// Standalone gateway: one public URL -> platform + /vscode + /n8n (Railway private network).
// Run: node hosting/railway/gateway.mjs
import http from 'node:http';
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';

const app = express();

// 1. Read Railway variables
const PORT = Number(process.env.PORT) || 3001;

const VSCODE_HOST = process.env.VSCODE_PROXY_HOST || 'fgom-vscode.railway.internal';
const VSCODE_PORT = process.env.VSCODE_PROXY_PORT || '8081';
const VSCODE_TOKEN = process.env.VSCODE_CONNECTION_TOKEN || '';

const N8N_HOST = process.env.N8N_PROXY_HOST || 'fgom-n8n.railway.internal';
const N8N_PORT = process.env.N8N_PROXY_PORT || '5678';

const VSCODE_TARGET = `http://${VSCODE_HOST}:${VSCODE_PORT}`;
const N8N_TARGET = `http://${N8N_HOST}:${N8N_PORT}`;

// Required behind Railway's public HTTPS proxy
app.set('trust proxy', 1);

// 2. VS Code proxy (/vscode)
const vscodeProxy = createProxyMiddleware({
  target: VSCODE_TARGET,
  changeOrigin: true,
  ws: true,
  pathFilter: '/vscode',
  // If the VS Code server runs WITHOUT --server-base-path /vscode, enable this to strip the prefix:
  // pathRewrite: { '^/vscode': '' },
  on: {
    proxyReq: (proxyReq, req) => {
      if (VSCODE_TOKEN && !req.url.includes('tkn=')) {
        proxyReq.setHeader('x-vscode-token', VSCODE_TOKEN);
      }
    },
    error: (err, req, res) => {
      console.error('[VSCode Proxy Error]:', err.message);
      if (res && !res.headersSent) {
        res.status(502).json({
          error: 'VS Code service is waking up or unavailable. Retry in a few seconds.',
        });
      }
    },
  },
});

// 3. n8n proxy (/n8n)
const n8nProxy = createProxyMiddleware({
  target: N8N_TARGET,
  changeOrigin: true,
  ws: true,
  pathFilter: '/n8n',
  // Note: requires N8N_PATH="/n8n/" on the fgom-n8n service
  on: {
    proxyReq: (proxyReq, req) => {
      proxyReq.setHeader('X-Forwarded-Host', req.headers.host || '');
      proxyReq.setHeader('X-Forwarded-Proto', 'https');
    },
    error: (err, req, res) => {
      console.error('[n8n Proxy Error]:', err.message);
      if (res && !res.headersSent) {
        res.status(502).json({ error: 'Could not reach the internal n8n service.' });
      }
    },
  },
});

// Register proxies before any body parser (e.g. express.json())
app.use(vscodeProxy);
app.use(n8nProxy);

// 4. Platform routes
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', port: PORT });
});

app.get('/', (req, res) => {
  res.send('FGOM21 AI Platform Running');
});

// 5. HTTP server + WebSocket upgrade for both proxies
const server = http.createServer(app);

server.on('upgrade', (req, socket, head) => {
  if (req.url?.startsWith('/vscode')) {
    return vscodeProxy.upgrade(req, socket, head);
  }
  if (req.url?.startsWith('/n8n')) {
    return n8nProxy.upgrade(req, socket, head);
  }
  socket.destroy();
});

// Listening on '::' accepts both IPv6 and IPv4 on Railway's private network
server.listen(PORT, '::', () => {
  console.log(`fgom21-ai listening on [::]:${PORT}`);
  console.log(`Proxying /vscode -> ${VSCODE_TARGET}`);
  console.log(`Proxying /n8n    -> ${N8N_TARGET}`);
});
