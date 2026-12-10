import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load local .env files if present without overriding already-set host/AI Studio Secrets.
dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ path: '.env', quiet: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PLACEHOLDER_VALUES = new Set([
  'MY_SUPABASE_URL',
  'MY_SUPABASE_ANON_OR_PUBLISHABLE_KEY',
  'https://your-project-ref.supabase.co',
]);

function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isDisallowedSecretKey(rawKey: string): boolean {
  if (rawKey.startsWith('sb_secret_')) {
    return true;
  }

  const parts = rawKey.split('.');
  if (parts.length !== 3) {
    return false;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '='
    );
    const decoded = Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(decoded) as { role?: unknown };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

function readPublicSupabaseConfig(): {
  configured: boolean;
  url: string | null;
  anonKey: string | null;
  missingVariables: Array<'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'>;
  invalidVariables: Array<'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'>;
  errorMessage: string | null;
} {
  // Never read SUPABASE_SERVICE_ROLE_KEY or any privileged secret here.
  const rawUrl = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  ).trim();

  const rawAnonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  const missingVariables: Array<'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'> =
    [];
  const invalidVariables: Array<'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'> =
    [];

  if (!rawUrl || PLACEHOLDER_VALUES.has(rawUrl)) {
    missingVariables.push('VITE_SUPABASE_URL');
  } else if (!isValidHttpUrl(rawUrl)) {
    invalidVariables.push('VITE_SUPABASE_URL');
  }

  if (!rawAnonKey || PLACEHOLDER_VALUES.has(rawAnonKey)) {
    missingVariables.push('VITE_SUPABASE_ANON_KEY');
  } else if (isDisallowedSecretKey(rawAnonKey)) {
    invalidVariables.push('VITE_SUPABASE_ANON_KEY');
  }

  if (missingVariables.length > 0 || invalidVariables.length > 0) {
    const messages: string[] = [];
    if (missingVariables.length > 0) {
      messages.push(
        `Missing required Supabase configuration: ${missingVariables.join(', ')}.`
      );
    }
    if (invalidVariables.includes('VITE_SUPABASE_URL')) {
      messages.push('Supabase URL must be a valid http:// or https:// URL.');
    }
    if (invalidVariables.includes('VITE_SUPABASE_ANON_KEY')) {
      messages.push(
        'Configured public key must be a publishable/anon key, never a service_role or secret key.'
      );
    }

    return {
      configured: false,
      url: null,
      anonKey: null,
      missingVariables,
      invalidVariables,
      errorMessage: messages.join(' '),
    };
  }

  return {
    configured: true,
    url: rawUrl,
    anonKey: rawAnonKey,
    missingVariables: [],
    invalidVariables: [],
    errorMessage: null,
  };
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Exposes ONLY public Supabase project URL and anon/publishable key.
  app.get('/api/supabase-config', (_req: Request, res: Response) => {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, proxy-revalidate'
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const payload = readPublicSupabaseConfig();
    res.status(200).json(payload);
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;
  const distDir = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.resolve(distDir, 'index.html');
  const isProduction = process.env.NODE_ENV === 'production';

  let mountedDevVite = false;
  if (!isProduction) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      mountedDevVite = true;
    } catch {
      mountedDevVite = false;
    }
  }

  if (!mountedDevVite) {
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('/{*splat}', (_req: Request, res: Response) => {
      if (fs.existsSync(distIndexHtml)) {
        res.sendFile(distIndexHtml);
        return;
      }
      res
        .status(503)
        .send('Application build not found. Run npm run build first.');
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Growvia server listening on http://0.0.0.0:${port}`);
  });
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  void startServer();
}
