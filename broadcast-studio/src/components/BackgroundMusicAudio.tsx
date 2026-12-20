import React, { useEffect, useRef } from 'react';
import type { BroadcastState } from '../../shared/types';

interface BackgroundMusicAudioProps {
  bgMusic?: BroadcastState['bgMusic'];
  emergencyBlank?: boolean;
}

/**
 * Headless Pre-Service / Intro Instrumental Music Player for OBS Browser Sources.
 * Automatically stays silent when `?mute=1` is present (used by Studio preview iframes
 * so audio only plays once inside OBS's Audio Mixer — zero double-echo!).
 * Supports smooth 1.4s fade-in and 3.0s smooth fade-out transitions.
 */
export const BackgroundMusicAudio: React.FC<BackgroundMusicAudioProps> = ({
  bgMusic,
  emergencyBlank = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFadeSeqRef = useRef<number>(bgMusic?.fadeOutSeq || 0);

  const isPreviewMuted =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mute') === '1';

  const rampVolume = (target: number, durationMs: number, onDone?: () => void) => {
    const el = audioRef.current;
    if (!el) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const startVol = el.volume;
    const startTime = performance.now();
    const clampedTarget = Math.max(0, Math.min(1, target));

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / Math.max(50, durationMs));
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * eased));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        onDone?.();
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = audioRef.current;
    if (!el || isPreviewMuted) return;
    const shouldPlay = Boolean(bgMusic?.playing && bgMusic?.fileUrl && !emergencyBlank);
    const targetVol = Math.max(0, Math.min(1, (bgMusic?.volume ?? 65) / 100));

    el.loop = bgMusic?.loop !== false;

    if (shouldPlay) {
      if (el.paused) {
        el.volume = 0.01;
        el.play()
          .then(() => rampVolume(targetVol, 1200))
          .catch(() => {});
      } else {
        rampVolume(targetVol, 350);
      }
    } else if (!el.paused) {
      rampVolume(0, 450, () => {
        el.pause();
        el.currentTime = 0;
      });
    }
  }, [bgMusic?.playing, bgMusic?.fileUrl, bgMusic?.volume, bgMusic?.loop, emergencyBlank, isPreviewMuted]);

  useEffect(() => {
    const seq = bgMusic?.fadeOutSeq || 0;
    if (seq > lastFadeSeqRef.current) {
      lastFadeSeqRef.current = seq;
      const el = audioRef.current;
      if (el && !el.paused && !isPreviewMuted) {
        rampVolume(0, 3000, () => {
          el.pause();
        });
      }
    }
  }, [bgMusic?.fadeOutSeq, isPreviewMuted]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (isPreviewMuted || !bgMusic?.fileUrl) return null;

  return <audio ref={audioRef} src={bgMusic.fileUrl} preload="auto" playsInline />;
};

interface GraphicAudioPlayerProps {
  visible: boolean;
  graphicsHidden?: boolean;
  emergencyBlank?: boolean;
  fields?: Record<string, string>;
}

/**
 * Plays optional audio/music attached to a Broadcast Graphic (fields._audioUrl)
 * with smooth fade-in when taken live and smooth fade-out when hidden or cleared.
 */
export const GraphicAudioPlayer: React.FC<GraphicAudioPlayerProps> = ({
  visible,
  graphicsHidden = false,
  emergencyBlank = false,
  fields,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastUrlRef = useRef<string>('');

  const isPreviewMuted =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mute') === '1';

  const audioUrl = (fields?._audioUrl || '').trim();
  const volumePct = Math.max(0, Math.min(100, Number(fields?._audioVolume ?? 70) || 70));
  const shouldLoop = fields?._audioLoop !== '0';
  const active = Boolean(visible && !graphicsHidden && !emergencyBlank && audioUrl);

  const rampVolume = (target: number, durationMs: number, onDone?: () => void) => {
    const el = audioRef.current;
    if (!el) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const startVol = el.volume;
    const startTime = performance.now();
    const clampedTarget = Math.max(0, Math.min(1, target));

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / Math.max(50, durationMs));
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * eased));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        onDone?.();
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = audioRef.current;
    if (!el || isPreviewMuted) return;

    if (active && audioUrl) {
      el.loop = shouldLoop;
      if (lastUrlRef.current !== audioUrl) {
        lastUrlRef.current = audioUrl;
        el.src = audioUrl;
        el.currentTime = 0;
        el.volume = 0.01;
        el.play()
          .then(() => rampVolume(volumePct / 100, 1100))
          .catch(() => {});
      } else if (el.paused) {
        el.volume = 0.01;
        el.play()
          .then(() => rampVolume(volumePct / 100, 1100))
          .catch(() => {});
      } else {
        rampVolume(volumePct / 100, 300);
      }
    } else if (!el.paused) {
      rampVolume(0, 1400, () => {
        el.pause();
        el.currentTime = 0;
      });
    }
  }, [active, audioUrl, volumePct, shouldLoop, isPreviewMuted]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (isPreviewMuted) return null;

  return <audio ref={audioRef} preload="auto" playsInline />;
};
