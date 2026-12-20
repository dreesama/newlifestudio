import React, { useEffect, useRef } from 'react';
import { CANVAS } from '../../tokens/designTokens';

export interface VolumetricShaderLayerProps {
  intensity?: number;
  /** Exact 0..1 periodic phase (t=0 === t=1) for mathematically seamless live video looping */
  loopProgress?: number;
  /** Gentle 0..1 glow breath multiplier */
  glowPulse?: number;
  /** Resolution multiplier: 2 for 4K/static masters, 1 for fast 60 FPS 1080p video rendering */
  dpr?: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Layer 3 — Mathematically Seamless Periodic Volumetric God-Rays & Floating Golden Sparkle Shader
 *
 * Every single ray oscillation, bokeh orbit, upward dust drift, and diamond twinkle uses exact
 * integer harmonic periods over loopProgress ∈ [0, 1), guaranteeing frame 0 === frame N with
 * zero jump or reset when looped continuously on church sanctuary TVs.
 */
export const VolumetricShaderLayer: React.FC<VolumetricShaderLayerProps> = ({
  intensity = 1,
  loopProgress = 0.25,
  glowPulse = 0.5,
  dpr = 2,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = CANVAS.width;
    const H = CANVAS.height;

    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (intensity <= 0.001) return;

    const TAU = Math.PI * 2;
    const p = ((loopProgress % 1) + 1) % 1;
    const sunX = W * 0.53 + Math.sin(TAU * p) * 28;
    const sunY = H * 0.07 + Math.cos(TAU * p) * 6;
    const breath = 0.92 + 0.16 * glowPulse;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Living Sunrise Corona Bloom
    const corona = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, W * 0.58);
    corona.addColorStop(0.0, `rgba(255, 253, 236, ${0.44 * intensity * breath})`);
    corona.addColorStop(0.22, `rgba(255, 224, 134, ${0.25 * intensity * breath})`);
    corona.addColorStop(0.55, `rgba(244, 180, 58, ${0.09 * intensity * breath})`);
    corona.addColorStop(1.0, 'rgba(244, 180, 58, 0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, W, H);

    // 2. Optically Blurred Periodic Volumetric God-Rays (18 shafts swaying & pulsing seamlessly)
    ctx.save();
    ctx.filter = 'blur(22px)';
    const rayRand = mulberry32(20261220);
    const rayCount = 18;
    for (let i = 0; i < rayCount; i++) {
      const u = i / (rayCount - 1);
      const baseAngle = Math.PI * (0.13 + u * 0.74) + (rayRand() - 0.5) * 0.05;
      const harmonic = rayRand() > 0.5 ? 2 : 1; // exact integer harmonic for seamless loop
      const phase = rayRand() * TAU;
      const sway = Math.sin(TAU * p * harmonic + phase) * 0.032;
      const pulse = 0.72 + 0.28 * Math.sin(TAU * p * (harmonic === 1 ? 2 : 1) + phase + 1.1);
      const angle = baseAngle + sway;

      const spread = 0.025 + rayRand() * 0.052;
      const length = H * (0.84 + rayRand() * 0.50);
      const alpha = (0.055 + rayRand() * 0.095) * pulse * intensity;

      const x1 = sunX + Math.cos(angle - spread) * length;
      const y1 = sunY + Math.sin(angle - spread) * length;
      const x2 = sunX + Math.cos(angle + spread) * length;
      const y2 = sunY + Math.sin(angle + spread) * length;
      const midX = sunX + Math.cos(angle) * length;
      const midY = sunY + Math.sin(angle) * length;

      const grad = ctx.createLinearGradient(sunX, sunY, midX, midY);
      grad.addColorStop(0.0, `rgba(255, 250, 222, ${alpha * 1.38})`);
      grad.addColorStop(0.32, `rgba(255, 224, 136, ${alpha * 0.88})`);
      grad.addColorStop(0.7, `rgba(245, 186, 66, ${alpha * 0.30})`);
      grad.addColorStop(1.0, 'rgba(245, 186, 66, 0)');

      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.restore();

    // 3. Breathing Cinema Anamorphic Horizontal Sun-Streak behind "THE UNSPEAKABLE GIFT"
    const flareY = 656;
    const flareX = W * 0.5 + Math.sin(TAU * p) * 90;
    const anamorphic = ctx.createRadialGradient(flareX, flareY, 8, flareX, flareY, 760);
    anamorphic.addColorStop(0.0, `rgba(255, 238, 174, ${(0.16 + 0.10 * glowPulse) * intensity})`);
    anamorphic.addColorStop(0.42, `rgba(244, 185, 63, ${(0.06 + 0.05 * glowPulse) * intensity})`);
    anamorphic.addColorStop(1.0, 'rgba(244, 185, 63, 0)');
    ctx.save();
    ctx.translate(flareX, flareY);
    ctx.scale(1.0, 0.15);
    ctx.translate(-flareX, -flareY);
    ctx.fillStyle = anamorphic;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // 4. Seamless Periodic Floating Golden Dust Motes, Warm Bokeh & Live Shimmering Sparkles
    const moteRand = mulberry32(9152026);
    const moteCount = 68;
    for (let i = 0; i < moteCount; i++) {
      const depth = moteRand(); // 0..0.55 sharp sparkle, 0.55..1.0 soft bokeh orb
      const baseX = moteRand() * W;
      const baseY = moteRand() * H;
      const phase = moteRand() * TAU;

      // Exact integer cycle counts ensure 100% invisible seam at p=0 & p=1
      const yCycles = depth > 0.65 ? 2 : 1;
      const swayAmp = 18 + moteRand() * 44;
      const swayHarmonic = moteRand() > 0.5 ? 2 : 1;
      const twinkleHarmonic = Math.floor(2 + moteRand() * 3); // 2, 3, or 4 cycles per loop

      const px = ((baseX + Math.sin(TAU * p * swayHarmonic + phase) * swayAmp) % W + W) % W;
      const py = ((baseY - yCycles * H * p) % H + H) % H;

      // Subtle quiet attenuation directly behind center text so typography stays ultra-crisp
      const dxCenter = Math.abs(px - W * 0.5) / (W * 0.40);
      const dyTheme = Math.abs(py - 680) / 160;
      const textQuietMask = dxCenter < 1 && dyTheme < 1 ? 0.36 : 1.0;

      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(TAU * p * twinkleHarmonic + phase));
      const radius = depth < 0.58 ? 2.0 + depth * 4.2 : 7 + (depth - 0.58) * 28;
      const moteAlpha =
        (depth < 0.58 ? 0.62 : 0.22) * twinkle * textQuietMask * intensity;

      const moteGrad = ctx.createRadialGradient(px, py, 0, px, py, radius);
      if (depth < 0.58) {
        moteGrad.addColorStop(0.0, `rgba(255, 254, 240, ${moteAlpha})`);
        moteGrad.addColorStop(0.42, `rgba(255, 226, 142, ${moteAlpha * 0.58})`);
        moteGrad.addColorStop(1.0, 'rgba(255, 210, 100, 0)');
      } else {
        moteGrad.addColorStop(0.0, `rgba(255, 242, 190, ${moteAlpha * 0.74})`);
        moteGrad.addColorStop(0.62, `rgba(255, 216, 118, ${moteAlpha * 0.42})`);
        moteGrad.addColorStop(0.88, `rgba(255, 236, 170, ${moteAlpha * 0.28})`);
        moteGrad.addColorStop(1.0, 'rgba(255, 216, 118, 0)');
      }

      ctx.beginPath();
      ctx.arc(px, py, radius, 0, TAU);
      ctx.fillStyle = moteGrad;
      ctx.fill();

      // Tapered 4-point diamond star flare on brightest foreground sparkles ("shiny live effect")
      if (depth < 0.22 && twinkle > 0.84) {
        const starLen = 10 + twinkle * 14;
        const w = 1.6;
        const sa = moteAlpha * 0.9;
        const fg = ctx.createRadialGradient(px, py, 0, px, py, starLen);
        fg.addColorStop(0, `rgba(255, 254, 242, ${sa})`);
        fg.addColorStop(0.45, `rgba(255, 232, 160, ${sa * 0.55})`);
        fg.addColorStop(1, 'rgba(255, 224, 138, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(px, py - starLen);
        ctx.lineTo(px + w, py - w);
        ctx.lineTo(px + starLen, py);
        ctx.lineTo(px + w, py + w);
        ctx.lineTo(px, py + starLen);
        ctx.lineTo(px - w, py + w);
        ctx.lineTo(px - starLen, py);
        ctx.lineTo(px - w, py - w);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }, [intensity, loopProgress, glowPulse, dpr]);

  return (
    <div
      className="poster-layer"
      style={{ mixBlendMode: 'screen' }}
      data-layer="volumetric-shader"
    >
      <canvas
        ref={canvasRef}
        style={{ width: CANVAS.width, height: CANVAS.height, display: 'block' }}
      />
    </div>
  );
};
