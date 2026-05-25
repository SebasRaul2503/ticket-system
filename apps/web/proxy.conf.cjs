// Dev-server proxy for /api and /health.
// Target is chosen by API_PROXY_TARGET so the same config works:
//   - inside the docker `web` container (compose sets it to http://api:3000)
//   - on the host running `pnpm web:dev` against host-published API (default).
const target = process.env.API_PROXY_TARGET || 'http://localhost:3000';

module.exports = {
  '/api': { target, secure: false, changeOrigin: true, logLevel: 'warn' },
  '/health': { target, secure: false, changeOrigin: true, logLevel: 'warn' },
};
