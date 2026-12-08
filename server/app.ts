import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, getDbStatus, initDb } from './db.ts';
import { seedInitialData } from './seed.ts';
import { fetchCherchellWeather, getCachedCherchellWeather } from './weather.ts';
import { publicRouter } from './routes/public.ts';
import { operationsRouter } from './routes/operations.ts';
import { businessRouter } from './routes/business.ts';
import { aiRouter } from './routes/ai.ts';
import { conciergeLiveRouter } from './routes/conciergeLive.ts';
import { aiAdminRouter } from './routes/aiAdmin.ts';
import { adminCopilotRouter } from './routes/adminCopilot.ts';

let initPromise: Promise<void> | null = null;

export function ensureAppInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await initDb();
      await seedInitialData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export function createApp(): express.Express {
  void ensureAppInitialized().catch((err) => {
    console.error('[Hôtel Césarée DB] Warm-up initialization failed:', err);
  });

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  app.use('/api', (_req, _res, next) => {
    ensureAppInitialized()
      .then(() => next())
      .catch(next);
  });

  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Vary', 'Cookie');
    next();
  });

  app.use(['/api/ai', '/api/live-token'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  const uploadsDir = process.env.VERCEL
    ? path.join('/tmp', 'cesaree-hotel-uploads')
    : path.resolve(process.cwd(), 'public', 'uploads');
  try {
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    app.use('/uploads', express.static(uploadsDir));
  } catch (dirErr) {
    console.warn('[Hôtel Césarée] Could not initialize uploads dir:', dirErr);
  }

  // Dynamic XML Sitemap for SEO
  app.get('/sitemap.xml', async (req, res, next) => {
    try {
      await ensureAppInitialized();
      const db = getDb();
      const rooms = (await db
        .prepare(`SELECT slug, updated_at FROM room_types WHERE is_active = 1`)
        .all()) as Array<{ slug: string; updated_at: string }>;
      const host = `${req.protocol}://${req.get('host') || 'hotel-cesaree.dz'}`;
      const staticPaths = ['/', '/heritage', '/rooms', '/dining', '/events', '/gallery', '/booking', '/contact', '/policies'];
      const urls = [
        ...staticPaths.map((p) => `<url><loc>${host}${p}</loc><changefreq>weekly</changefreq></url>`),
        ...rooms.map((r) => `<url><loc>${host}/rooms/${r.slug}</loc><changefreq>weekly</changefreq></url>`),
      ];
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
      );
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      ok: true,
      property: 'Hôtel Césarée',
      motto: 'Histoire et Culture',
      location: 'Cherchell, Wilaya de Tipasa, Algeria',
      timezone: 'Africa/Algiers',
      database: getDbStatus(),
    });
  });

  app.get('/api/weather', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    try {
      const data = await fetchCherchellWeather(forceRefresh);
      res.setHeader('Cache-Control', forceRefresh ? 'no-store' : 'public, max-age=300');
      res.json(data);
    } catch {
      const cached = getCachedCherchellWeather();
      if (cached) {
        res.setHeader('Cache-Control', 'public, max-age=60');
        res.json(cached);
        return;
      }
      res.status(503).json({ error: 'Météo de Cherchell temporairement indisponible.' });
    }
  });

  // Mount REST routers
  app.use('/api/public', publicRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api', conciergeLiveRouter);
  app.use('/api/admin/ai/copilot', adminCopilotRouter);
  app.use('/api/admin/ai', aiAdminRouter);
  app.use('/api/admin', operationsRouter);
  app.use('/api/admin', businessRouter);

  app.use(
    (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      console.error('[Hôtel Césarée API Error]', err?.stack || err?.message || err);
      const status = Number(err?.status) || 500;
      const safeMessage =
        status >= 500 && process.env.VERCEL
          ? 'Une erreur serveur inattendue est survenue.'
          : err?.message || 'Erreur interne du serveur';
      res.status(status).json({ ok: false, error: safeMessage });
    }
  );

  return app;
}
