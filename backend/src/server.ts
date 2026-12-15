import 'dotenv/config';
import app from './app';
import { env } from './config/env';

// ── Start ─────────────────────────────────────────────────────────────────────
const server = app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`\n🚀 StudRoom API listening on port ${env.PORT}`);
  console.log(`   Environment : ${env.NODE_ENV}`);
  console.log(`   Frontend URL: ${env.FRONTEND_URL}`);
  console.log(`   Trust proxy : ${String(env.TRUST_PROXY)}`);
  console.log(`   Health check: /api/v1/health\n`);
});

// ── Graceful Shutdown (Render / Railway / Docker / K8s) ───────────────────────
function shutdown(signal: string) {
  console.log(`[SERVER] ${signal} received — closing HTTP server gracefully...`);
  server.close(() => {
    console.log('[SERVER] HTTP server closed.');
    process.exit(0);
  });
  // Force exit if connections hang beyond 10s
  setTimeout(() => {
    console.error('[SERVER] Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
