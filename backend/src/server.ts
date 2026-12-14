import 'dotenv/config';
import app from './app';
import { env } from './config/env';

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(env.PORT, () => {
  console.log(`\n🚀 StudRoom API running on http://localhost:${env.PORT}`);
  console.log(`   Environment : ${env.NODE_ENV}`);
  console.log(`   Frontend URL: ${env.FRONTEND_URL}`);
  console.log(`   Health check: http://localhost:${env.PORT}/api/v1/health\n`);
});

export default app;
