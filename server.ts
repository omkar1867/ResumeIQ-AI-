import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  analyzeResume,
  improveResume,
  matchJobDescription,
} from './server/aiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function formatApiError(error: unknown): { status: number; message: string } {
  const errObj = error as { statusCode?: number; status?: number; message?: string };
  const rawMessage =
    typeof errObj?.message === 'string'
      ? errObj.message
      : 'An unexpected error occurred while processing the request.';

  if (errObj?.statusCode && errObj.statusCode >= 400 && errObj.statusCode < 600) {
    return { status: errObj.statusCode, message: rawMessage };
  }
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        'The server Gemini API key is invalid or unauthorized. Please verify your key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message:
        'The AI service quota is temporarily reached. Please wait a moment and try again.',
    };
  }
  if (errObj?.status === 400) {
    return { status: 400, message: rawMessage };
  }
  return {
    status: 500,
    message: rawMessage.slice(0, 300),
  };
}

async function startServer() {
  const app = express();

  // Disable X-Powered-By header
  app.disable('x-powered-by');

  // Strict body size limit (no permanent file storage, stateless JSON text payload only)
  app.use(express.json({ limit: '512kb' }));

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health endpoint (exposes zero secrets or user data)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'ResumeIQ AI' });
  });

  // Stateless ATS Resume Analyzer — never logs resume content or writes it to disk
  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const { resumeText, fileName, fileType, fileSizeBytes } = req.body ?? {};
      if (typeof resumeText !== 'string' || !resumeText.trim()) {
        res.status(400).json({ error: 'Missing resume text payload.' });
        return;
      }
      const result = await analyzeResume({
        resumeText,
        fileName: typeof fileName === 'string' ? fileName : 'resume.pdf',
        fileType: fileType === 'DOCX' ? 'DOCX' : 'PDF',
        fileSizeBytes: typeof fileSizeBytes === 'number' ? fileSizeBytes : 0,
      });
      res.json(result);
    } catch (error) {
      const formatted = formatApiError(error);
      // Log only status/type, never resume contents
      console.error(`[api/analyze] status=${formatted.status}`);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Stateless Job Description Matcher
  app.post('/api/match', async (req: Request, res: Response) => {
    try {
      const { resumeText, jobDescription } = req.body ?? {};
      if (typeof resumeText !== 'string' || typeof jobDescription !== 'string') {
        res.status(400).json({ error: 'Both resumeText and jobDescription are required.' });
        return;
      }
      const result = await matchJobDescription({ resumeText, jobDescription });
      res.json(result);
    } catch (error) {
      const formatted = formatApiError(error);
      console.error(`[api/match] status=${formatted.status}`);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Stateless AI Resume Improver
  app.post('/api/improve', async (req: Request, res: Response) => {
    try {
      const { resumeText, jobDescription, focusMode } = req.body ?? {};
      if (typeof resumeText !== 'string' || !resumeText.trim()) {
        res.status(400).json({ error: 'resumeText is required.' });
        return;
      }
      const validModes = new Set(['full', 'summary', 'experience', 'projects', 'skills']);
      const mode =
        typeof focusMode === 'string' && validModes.has(focusMode)
          ? (focusMode as 'full' | 'summary' | 'experience' | 'projects' | 'skills')
          : 'full';
      const result = await improveResume({
        resumeText,
        jobDescription: typeof jobDescription === 'string' ? jobDescription : '',
        focusMode: mode,
      });
      res.json(result);
    } catch (error) {
      const formatted = formatApiError(error);
      console.error(`[api/improve] status=${formatted.status}`);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Ensure manifest.webmanifest always serves with correct MIME type and fresh cache rules
  app.use((req, res, next) => {
    if (req.path.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else if (req.path === '/sw.js' || req.path === '/dev-sw.js') {
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
    next();
  });

  // Serve Vite middlewares in development or static dist in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders(res, filePath) {
            if (filePath.endsWith('sw.js')) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
              res.setHeader('Service-Worker-Allowed', '/');
            } else if (filePath.endsWith('.webmanifest')) {
              res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-cache, must-revalidate');
            }
          },
        })
      );
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API endpoint not found.' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResumeIQ AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
