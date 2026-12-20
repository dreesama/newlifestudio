/**
 * Seamless 60 FPS Live Church TV Loop Video Exporter (1920×1080 @ 60 FPS, H.264 MP4)
 *
 * Streams deterministic frames directly from headless Chrome CDP into ffmpeg stdin
 * (zero large temporary frame folders on disk, low RAM footprint, bt.709 color profile,
 * faststart MP4 compatible with all Smart TVs, USB players, ProPresenter, OBS & EasyWorship).
 *
 * Usage:
 *   npm run export:video
 *   node scripts/export-loop-video.mjs [fps=60] [seconds=12] [script=alex]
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

function findFfmpeg() {
  try {
    const pyOut = execSync(
      'python -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"',
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (pyOut && fs.existsSync(pyOut)) return pyOut;
  } catch {
    // fallback to PATH
  }
  return 'ffmpeg';
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 5185;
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
    // Already exited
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

function writeBuffer(stream, buf) {
  return new Promise((resolve, reject) => {
    if (!stream.write(buf)) {
      const onDrain = () => {
        stream.off('error', onError);
        resolve();
      };
      const onError = (err) => {
        stream.off('drain', onDrain);
        reject(err);
      };
      stream.once('drain', onDrain);
      stream.once('error', onError);
    } else {
      resolve();
    }
  });
}

async function main() {
  const fps = Number(process.argv[2] || 60);
  const seconds = Number(process.argv[3] || 12);
  const script = process.argv[4] || 'alex';
  const totalFrames = fps * seconds;

  fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  const outMp4 = path.join(
    EXPORTS_DIR,
    `new-life-thanksgiving-2026-live-loop-1080p${fps}.mp4`
  );
  const ffmpegPath = findFfmpeg();
  const vitePort = await getFreePort();
  const cdpPort = await getFreePort();
  const userDataDir = path.join(ROOT, '.tmp-chrome-video-profile');
  fs.rmSync(userDataDir, { recursive: true, force: true });

  console.log(`Starting ${LOGICAL_WIDTH}x${LOGICAL_HEIGHT} @ ${fps} FPS (${seconds}s = ${totalFrames} frames) seamless loop render...`);
  console.log(`Encoder: ${ffmpegPath}`);

  const vite = spawn(
    process.platform === 'win32' ? 'cmd.exe' : 'npx',
    process.platform === 'win32'
      ? ['/c', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort']
      : ['vite', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let chrome;
  let cdp;
  let ffmpeg;

  try {
    await waitForHttp(`http://127.0.0.1:${vitePort}/`);
    const browserPath = findBrowser();

    chrome = spawn(
      browserPath,
      [
        '--headless=new',
        '--no-sandbox',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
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

    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${vitePort}/?video=true&layout=radiant&scene=sunrise&script=${script}&frame=0`,
    });
    await loaded;

    // Wait for all local fonts and images to decode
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
          return true;
        })()
      `,
      awaitPromise: true,
      returnByValue: true,
    });

    // Launch ffmpeg stdin pipe (high-quality broadcast H.264 MP4)
    ffmpeg = spawn(
      ffmpegPath,
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        '-framerate', String(fps),
        '-i', 'pipe:0',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '16',
        '-pix_fmt', 'yuv420p',
        '-color_primaries', 'bt709',
        '-color_trc', 'bt709',
        '-colorspace', 'bt709',
        '-movflags', '+faststart',
        outMp4,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] }
    );

    let ffmpegStderr = '';
    ffmpeg.stderr.on('data', (chunk) => {
      ffmpegStderr += chunk.toString();
    });

    const ffmpegDone = new Promise((resolve, reject) => {
      ffmpeg.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}: ${ffmpegStderr.slice(-600)}`));
      });
      ffmpeg.on('error', reject);
    });

    const t0 = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      // Map frame index cleanly to the 720-frame loop period (scales proportionally if fps != 60)
      const loopFrame = (f / totalFrames) * 720;
      await cdp.send('Runtime.evaluate', {
        expression: `
          (async () => {
            window.__SET_LOOP_FRAME__(${loopFrame.toFixed(4)});
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            return true;
          })()
        `,
        awaitPromise: true,
        returnByValue: true,
      });

      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 95,
        fromSurface: true,
        clip: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, scale: 1 },
      });

      await writeBuffer(ffmpeg.stdin, Buffer.from(data, 'base64'));

      if ((f + 1) % 60 === 0 || f === totalFrames - 1) {
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        const pct = (((f + 1) / totalFrames) * 100).toFixed(0);
        console.log(`Rendered frame ${f + 1}/${totalFrames} (${pct}%) — ${elapsed}s elapsed`);
      }
    }

    ffmpeg.stdin.end();
    await ffmpegDone;

    const sizeMb = (fs.statSync(outMp4).size / 1024 / 1024).toFixed(2);
    console.log(`Exported Seamless Loop Video: ${outMp4} (${sizeMb} MB)`);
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
