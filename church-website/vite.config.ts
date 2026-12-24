import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_ROUTE = '/__nlcjc_store';
const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
  onFinish?: () => void
) {
  if (res.writableEnded) return;
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload), onFinish);
}

function isValidStoreShape(value: unknown): value is {
  version: 1;
  signups: unknown[];
  maintenance: Record<string, unknown>;
  prayerWall: unknown[];
} {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    obj.version === 1 &&
    Array.isArray(obj.signups) &&
    Boolean(obj.maintenance) &&
    typeof obj.maintenance === 'object' &&
    !Array.isArray(obj.maintenance) &&
    Array.isArray(obj.prayerWall)
  );
}

function localFileStorePlugin(): Plugin {
  const dataDir = path.resolve(__dirname, 'data');
  const storeFile = path.join(dataDir, 'site-store.json');
  let writeQueue: Promise<void> = Promise.resolve();

  const enqueueWrite = (serialized: string): Promise<void> => {
    const nextWrite = writeQueue.then(async () => {
      await fs.mkdir(dataDir, { recursive: true });
      const tmpFile = path.join(
        dataDir,
        `site-store.json.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
      );
      try {
        await fs.writeFile(tmpFile, serialized, 'utf-8');
        await fs.rename(tmpFile, storeFile);
      } catch (err) {
        await fs.unlink(tmpFile).catch(() => {});
        throw err;
      }
    });
    writeQueue = nextWrite.catch(() => {});
    return nextWrite;
  };

  const middleware: Connect.NextHandleFunction = (
    req: IncomingMessage,
    res: ServerResponse,
    next: Connect.NextFunction
  ) => {
    const pathname = (req.url ?? '').split('?')[0];
    if (pathname !== STORE_ROUTE) {
      next();
      return;
    }

    const method = (req.method ?? 'GET').toUpperCase();

    if (method === 'GET') {
      fs.readFile(storeFile, 'utf-8')
        .then((raw) => {
          try {
            const parsed = JSON.parse(raw) as unknown;
            sendJson(res, 200, { ok: true, data: parsed });
          } catch {
            sendJson(res, 200, { ok: true, data: null });
          }
        })
        .catch(() => {
          sendJson(res, 200, { ok: true, data: null });
        });
      return;
    }

    if (method === 'PUT') {
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      let aborted = false;

      const contentLengthHeader = req.headers['content-length'];
      const declaredLength =
        typeof contentLengthHeader === 'string' ? Number(contentLengthHeader) : NaN;
      if (Number.isFinite(declaredLength) && declaredLength > MAX_PAYLOAD_BYTES) {
        aborted = true;
        sendJson(
          res,
          413,
          { ok: false, error: 'Payload too large' },
          { Connection: 'close' },
          () => {
            if (!req.destroyed) req.destroy();
          }
        );
        return;
      }

      req.on('data', (chunk: Buffer | string) => {
        if (aborted) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > MAX_PAYLOAD_BYTES) {
          aborted = true;
          chunks.length = 0;
          sendJson(
            res,
            413,
            { ok: false, error: 'Payload too large' },
            { Connection: 'close' },
            () => {
              if (!req.destroyed) req.destroy();
            }
          );
          return;
        }
        chunks.push(buf);
      });

      req.on('error', () => {
        if (aborted) return;
        aborted = true;
        chunks.length = 0;
        sendJson(res, 400, { ok: false, error: 'Request stream error' });
      });

      req.on('end', () => {
        if (aborted) return;
        const rawBody = Buffer.concat(chunks).toString('utf-8');
        chunks.length = 0;

        let parsed: unknown;
        try {
          parsed = JSON.parse(rawBody);
        } catch {
          sendJson(res, 400, { ok: false, error: 'Invalid JSON payload' });
          return;
        }

        if (!isValidStoreShape(parsed)) {
          sendJson(res, 400, { ok: false, error: 'Invalid store payload shape' });
          return;
        }

        const serialized = JSON.stringify(parsed, null, 2);
        enqueueWrite(serialized)
          .then(() => {
            sendJson(res, 200, { ok: true });
          })
          .catch(() => {
            sendJson(res, 500, { ok: false, error: 'Failed to persist store' });
          });
      });
      return;
    }

    sendJson(
      res,
      405,
      { ok: false, error: 'Method not allowed' },
      { Allow: 'GET, PUT' }
    );
  };

  return {
    name: 'nlcjc-local-file-store',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localFileStorePlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'motion-vendor': ['motion', 'lenis'],
        },
      },
    },
  },
});
