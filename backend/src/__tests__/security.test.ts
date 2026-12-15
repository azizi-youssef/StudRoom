import request from 'supertest';
import app from '../app';

const ORIGIN = 'https://studroom.test';
const login = (ip: string) =>
  request(app)
    .post('/api/v1/auth/login')
    .set('Origin', ORIGIN)
    .set('X-Forwarded-For', ip)
    .send({ email: 'nobody@example.com', password: 'wrong-password' });

describe('Health check', () => {
  it('répond 200 sans authentification', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});

describe('Readiness', () => {
  it('répond sans fuite de détails (base non requise hors production)', async () => {
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.data.checks.database).toBe('skipped');
    expect(JSON.stringify(res.body)).not.toMatch(/supabase|key|secret/i);
  });
});

describe('Garde CSRF (vérification d\'origine)', () => {
  it('refuse une mutation depuis une origine inconnue', async () => {
    const res = await request(app)
      .post('/api/v1/contact')
      .set('Origin', 'https://evil.example')
      .send({});
    expect(res.status).toBe(403);
  });

  it('refuse un Referer étranger quand Origin est absent', async () => {
    const res = await request(app)
      .post('/api/v1/contact')
      .set('Referer', 'https://evil.example/page')
      .send({});
    expect(res.status).toBe(403);
  });

  it('refuse une mutation sans Origin ni Referer si le cookie de session est présent', async () => {
    const res = await request(app)
      .post('/api/v1/contact')
      .set('Cookie', 'studroom_token=anything')
      .send({});
    expect(res.status).toBe(403);
  });

  it('laisse passer une origine autorisée (échoue plus loin sur la validation, pas sur CSRF)', async () => {
    const res = await request(app).post('/api/v1/contact').set('Origin', ORIGIN).send({});
    expect(res.status).not.toBe(403);
  });

  it('accepte les origines supplémentaires configurées', async () => {
    const res = await request(app)
      .post('/api/v1/contact')
      .set('Origin', 'https://preview.studroom.test')
      .send({});
    expect(res.status).not.toBe(403);
  });

  it('ne bloque jamais les requêtes en lecture', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(200);
  });
});

describe('Rate limiting derrière un proxy (TRUST_PROXY=1)', () => {
  it('limite par IP cliente : une IP bloquée n\'affecte pas les autres', async () => {
    // L'API de test n'a pas de proxy réel : la dernière entrée de X-Forwarded-For est l'IP vue par le proxy de confiance
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await login('203.0.113.10')).status;
    expect(last).toBe(429);

    const other = await login('203.0.113.11');
    expect(other.status).not.toBe(429);
  });

  it('ne se laisse pas contourner en falsifiant le début de X-Forwarded-For', async () => {
    let last = 0;
    for (let i = 0; i < 11; i++) {
      // L'attaquant change l'IP « d'origine » à chaque requête ; le proxy de confiance ajoute toujours 203.0.113.20
      last = (await login(`10.0.0.${i}, 203.0.113.20`)).status;
    }
    expect(last).toBe(429);
  });
});

describe('Routes protégées', () => {
  it('refuse l\'accès admin sans session', async () => {
    const res = await request(app).get('/api/v1/admin/users');
    expect([401, 403]).toContain(res.status);
  });

  it('refuse un jeton invalide', async () => {
    const res = await request(app).get('/api/v1/admin/users').set('Authorization', 'Bearer not-a-jwt');
    expect(res.status).toBe(401);
  });

  it('répond 404 JSON sur une route inconnue', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
  });
});
