/**
 * Headless 16:9 Widescreen Campaign Master Exporter
 * Exports:
 *   - 3840 × 2160 4K UHD Master PNG
 *   - 1920 × 1080 Full HD Delivery PNG
 *   -  960 × 540  Reduced Distance Preview PNG
 *   - 16:9 Print-Ready PDF (embedded vector fonts)
 *   - Optional 3 Supporting Chapter Presentation Frames (1920 × 1080)
 *
 * Usage:
 *   npm run export
 *   node scripts/export-deliverables.mjs [mode=all|poster|promised|manifested|gratitude] [outDir=./exports]
 */

import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXPORTS_DIR = path.join(ROOT, 'exports');

const LOGICAL_WIDTH = 1920;
const LOGICAL_HEIGHT = 1080;

const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  for (const p of CHROME_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome or Edge executable found.');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 5181;
      server.close(() => resolve(port));
    });
  });
}

function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // Process already exited
  }
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(url, (res) => {
          res.resume();
          if (res.statusCode && res.statusCode < 500) resolve();
          else reject(new Error(`HTTP ${res.statusCode}`));
        });
        req.on('error', reject);
        req.setTimeout(1500, () => {
          req.destroy();
          reject(new Error('timeout'));
        });
      });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method) {
    return new Promise((resolve) => {
      const list = this.listeners.get(method) || [];
      const wrapped = (params) => {
        this.listeners.set(
          method,
          (this.listeners.get(method) || []).filter((f) => f !== wrapped)
        );
        resolve(params);
      };
      list.push(wrapped);
      this.listeners.set(method, list);
    });
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function renderWidescreen(
  cdp,
  url,
  { png540p, png1080p, png4k, pdf }
) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded;

  await cdp.send('Runtime.evaluate', {
    expression: `
      (async () => {
        await document.fonts.ready;
        const imgs = Array.from(document.images);
        await Promise.all(
          imgs.map((img) =>
            img.complete
              ? img.decode().catch(() => {})
              : new Promise((r) => {
                  img.onload = r;
                  img.onerror = r;
                })
          )
        );
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return { fontsLoaded: document.fonts.size, imagesDecoded: imgs.length };
      })()
    `,
    awaitPromise: true,
    returnByValue: true,
  });

  if (png1080p) {
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      clip: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, scale: 1 },
    });
    fs.writeFileSync(png1080p, Buffer.from(data, 'base64'));
    console.log('Exported 1920x1080 Full HD PNG:', png1080p);
  }

  if (png540p) {
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      clip: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, scale: 0.5 },
    });
    fs.writeFileSync(png540p, Buffer.from(data, 'base64'));
    console.log('Exported 960x540 Preview PNG:', png540p);
  }

  if (png4k) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await new Promise((r) => setTimeout(r, 180));
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      clip: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, scale: 1 },
    });
    fs.writeFileSync(png4k, Buffer.from(data, 'base64'));
    console.log('Exported 3840x2160 4K UHD Master PNG:', png4k);
  }

  if (pdf) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send('Emulation.setEmulatedMedia', { media: 'print' });
    await new Promise((r) => setTimeout(r, 150));
    const { data } = await cdp.send('Page.printToPDF', {
      printBackground: true,
      paperWidth: LOGICAL_WIDTH / 96,
      paperHeight: LOGICAL_HEIGHT / 96,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
      scale: 1,
      preferCSSPageSize: true,
    });
    fs.writeFileSync(pdf, Buffer.from(data, 'base64'));
    console.log('Exported 16:9 Print-Ready PDF:', pdf);
    await cdp.send('Emulation.setEmulatedMedia', { media: 'screen' });
  }
}

async function main() {
  const mode = process.argv[2] || 'all';
  const outDir = process.argv[3] ? path.resolve(process.argv[3]) : EXPORTS_DIR;
  fs.mkdirSync(outDir, { recursive: true });

  const vitePort = await getFreePort();
  const cdpPort = await getFreePort();
  const userDataDir = path.join(ROOT, '.tmp-chrome-profile');
  fs.rmSync(userDataDir, { recursive: true, force: true });

  const vite = spawn(
    process.platform === 'win32' ? 'cmd.exe' : 'npx',
    process.platform === 'win32'
      ? ['/c', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort']
      : ['vite', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let chrome;
  let cdp;

  try {
    await waitForHttp(`http://127.0.0.1:${vitePort}/`);
    const browserPath = findBrowser();

    chrome = spawn(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: 'pipe' }
    );

    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/version`);
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    if (mode === 'poster' || mode === 'all') {
      await renderWidescreen(
        cdp,
        `http://127.0.0.1:${vitePort}/?render=true&mode=poster`,
        {
          png540p: path.join(outDir, 'new-life-thanksgiving-2026-960x540-preview.png'),
          png1080p: path.join(outDir, 'new-life-thanksgiving-2026-1920x1080.png'),
          png4k: path.join(outDir, 'new-life-thanksgiving-2026-4k-3840x2160.png'),
          pdf: path.join(outDir, 'new-life-thanksgiving-2026-16x9.pdf'),
        }
      );
    }

    if (mode === 'all') {
      const chapters = ['promised', 'manifested', 'gratitude'];
      for (const ch of chapters) {
        await renderWidescreen(
          cdp,
          `http://127.0.0.1:${vitePort}/?render=true&mode=${ch}`,
          {
            png1080p: path.join(outDir, `chapter-${ch}-1920x1080.png`),
          }
        );
      }
    } else if (['promised', 'manifested', 'gratitude'].includes(mode)) {
      await renderWidescreen(
        cdp,
        `http://127.0.0.1:${vitePort}/?render=true&mode=${mode}`,
        {
          png1080p: path.join(outDir, `chapter-${mode}-1920x1080.png`),
        }
      );
    }
  } finally {
    if (cdp) cdp.close();
    killTree(chrome);
    killTree(vite);
    await new Promise((r) => setTimeout(r, 350));
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
