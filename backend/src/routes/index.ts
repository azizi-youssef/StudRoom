import { Router } from 'express';
import propertyRoutes from './property.routes';
import roomRoutes from './room.routes';
import bookingRoutes from './booking.routes';
import landlordRoutes from './landlord.routes';
import contactRoutes from './contact.routes';
import metaRoutes from './meta.routes';
import authRoutes from './auth.routes';
import adminRoutes from './admin.routes';
import { env } from '../config/env';
import { getSupabaseAdmin } from '../config/supabase';

const router = Router();

// Liveness : le processus répond (utilisé par la plateforme pour redémarrer un conteneur bloqué)
router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', version: 'v1', timestamp: new Date().toISOString() } });
});

// Readiness : l'API peut réellement servir du trafic (base de données joignable).
// Les détails d'erreur ne sont jamais renvoyés au client.
router.get('/health/ready', async (_req, res) => {
  let database: 'ok' | 'error' | 'skipped' = 'skipped';

  // Hors production, la base est facultative (jeux de données en mémoire autorisés)
  if (env.isProd()) {
    try {
      const supabase = getSupabaseAdmin();
      if (!supabase) throw new Error('not configured');
      const query = supabase.from('cities').select('id').limit(1);
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000).unref());
      const { error } = (await Promise.race([query, timeout])) as { error: unknown };
      database = error ? 'error' : 'ok';
    } catch {
      database = 'error';
    }
  }

  const ready = database !== 'error';
  res.status(ready ? 200 : 503).json({
    success: ready,
    data: { status: ready ? 'ready' : 'unavailable', checks: { database }, timestamp: new Date().toISOString() },
  });
});

// Auth & Domain routes
router.use('/auth', authRoutes);
router.use('/properties', propertyRoutes);
router.use('/rooms', roomRoutes);
router.use('/booking-requests', bookingRoutes);
router.use('/landlord-properties', landlordRoutes);
router.use('/contact', contactRoutes);

// Protected Admin Back-Office routes (/api/v1/admin/*)
router.use('/admin', adminRoutes);

// Reference data routes (cities, universities, amenities)
router.use('/', metaRoutes);

export default router;
