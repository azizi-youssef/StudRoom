import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';

import { env } from './config/env';
import { corsOptions } from './config/cors';
import { csrfOriginGuard } from './middleware/csrf.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { notFoundMiddleware } from './middleware/not-found.middleware';
import apiRoutes from './routes/index';

const app = express();

// ── Proxy de confiance ───────────────────────────────────────────────────────
// Nécessaire pour que req.ip (rate limiting, logs) soit l'IP du client et non celle du proxy.
app.set('trust proxy', env.TRUST_PROXY);

// ── Security ──────────────────────────────────────────────────────────────────
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc:  ["'self'"],
        styleSrc:   ["'self'"],
        imgSrc:     ["'self'", 'data:', 'https://images.unsplash.com'],
        connectSrc: ["'self'"],
        fontSrc:    ["'self'"],
        objectSrc:  ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    crossOriginEmbedderPolicy: false, // allow embedding for map iframes
  })
);
app.use(cors(corsOptions));
app.use(cookieParser(env.COOKIE_SECRET));

// ── CSRF : vérification de l'origine des requêtes qui modifient l'état ────────
app.use(csrfOriginGuard);

// ── Rate Limiting ─────────────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Trop de requêtes. Veuillez réessayer dans quelques minutes.' } },
});
app.use(limiter);

// Stricter limit for mutation endpoints
const mutateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/v1/booking-requests', mutateLimiter);
app.use('/api/v1/contact', mutateLimiter);
app.use('/api/v1/landlord-properties', mutateLimiter);

// Strict rate limit for authentication endpoints to prevent brute-force attacks
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Trop de tentatives de connexion. Par mesure de sécurité, veuillez patienter 15 minutes.',
    },
  },
});
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.use('/api/v1/auth/google', authLimiter);

// ── Logging ───────────────────────────────────────────────────────────────────
app.use(morgan(env.isDev() ? 'dev' : 'combined'));

// ── Body Parsing ──────────────────────────────────────────────────────────────
// Limite élevée uniquement pour le back-office admin (images en data URL) ;
// body-parser ignore les requêtes déjà parsées, la limite stricte s'applique ailleurs.
app.use('/api/v1/admin', express.json({ limit: '15mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ limit: '100kb', extended: true }));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/v1', apiRoutes);

// ── 404 & Error Handlers ─────────────────────────────────────────────────────
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
