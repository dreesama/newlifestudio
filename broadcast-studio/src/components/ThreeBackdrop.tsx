import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { MoodTheme, RenderQuality } from '../../shared/types';

interface ThreeBackdropProps {
  mood: MoodTheme;
  quality: RenderQuality;
  sparkleBurstSeq?: number;
  transparent?: boolean;
  className?: string;
}

const MOOD_PALETTES: Record<
  MoodTheme,
  {
    bgA: string;
    bgB: string;
    glowA: string;
    glowB: string;
    particleA: string;
    particleB: string;
  }
> = {
  'thanksgiving-gold': {
    bgA: '#130b08',
    bgB: '#26140f',
    glowA: '#f2b84b',
    glowB: '#9e1b32',
    particleA: '#fff4cc',
    particleB: '#e5b24d',
  },
  'sanctuary-emerald': {
    bgA: '#070f0c',
    bgB: '#0f231a',
    glowA: '#60bc67',
    glowB: '#cfaf78',
    particleA: '#e8fff0',
    particleB: '#cfaf78',
  },
  'prayer-amber': {
    bgA: '#0b0908',
    bgB: '#1c140e',
    glowA: '#d99b4e',
    glowB: '#6a411f',
    particleA: '#fde7bd',
    particleB: '#c2853e',
  },
  'celebration-party': {
    bgA: '#15080f',
    bgB: '#23160c',
    glowA: '#ffd25a',
    glowB: '#60bc67',
    particleA: '#ffffff',
    particleB: '#ffcb47',
  },
  'minimal-clean': {
    bgA: '#0c0b0a',
    bgB: '#151311',
    glowA: '#cfaf78',
    glowB: '#383028',
    particleA: '#f5ead6',
    particleB: '#cfaf78',
  },
};

const AURORA_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const AURORA_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uBgA;
  uniform vec3 uBgB;
  uniform vec3 uGlowA;
  uniform vec3 uGlowB;

  void main() {
    vec2 uv = vUv;
    float t = uTime * 0.22;

    // Warm obsidian-to-umber vertical sanctuary base
    vec3 col = mix(uBgA, uBgB, smoothstep(0.0, 1.0, uv.y * 0.85 + 0.1));

    // Overhead volumetric sunrise corona
    vec2 sun = vec2(0.52 + sin(t * 0.8) * 0.05, 0.88 + cos(t * 0.6) * 0.02);
    float dSun = length((uv - sun) * vec2(1.4, 1.0));
    float corona = exp(-dSun * 3.1) * 0.58;
    col += uGlowA * corona;

    // Periodic volumetric god-rays fanning smoothly from overhead
    vec2 dir = uv - sun;
    float ang = atan(dir.y, dir.x);
    float rays =
      pow(max(0.0, sin(ang * 9.0 + t * 1.15) * 0.5 + 0.5), 3.0) * 0.16 +
      pow(max(0.0, sin(ang * 15.0 - t * 0.85) * 0.5 + 0.5), 4.0) * 0.11;
    float rayMask = smoothstep(1.25, 0.1, length(dir));
    col += mix(uGlowA, uGlowB, 0.35) * rays * rayMask;

    // Subtle secondary horizon velvet ribbon
    float wave = sin(uv.x * 4.2 + t * 1.4) * 0.06 + cos(uv.x * 2.5 - t * 0.9) * 0.05;
    float ribbon = exp(-abs(uv.y - (0.32 + wave)) * 7.5) * 0.28;
    col += uGlowB * ribbon;

    // Soft cinema vignette
    float vig = smoothstep(1.15, 0.28, length((uv - 0.5) * vec2(1.25, 1.05)));
    col *= mix(0.55, 1.0, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Real-Time Three.js WebGL Volumetric Sanctuary Backdrop & 3D Golden Embers / Sparkle Burst Engine.
 * Gracefully degrades to zero-GPU CSS radial gradient when quality === 'lite' or WebGL unavailable.
 */
export const ThreeBackdrop: React.FC<ThreeBackdropProps> = ({
  mood,
  quality,
  sparkleBurstSeq = 0,
  transparent = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const burstTriggerRef = useRef<(() => void) | null>(null);
  const lastBurstRef = useRef<number>(sparkleBurstSeq);

  useEffect(() => {
    if (sparkleBurstSeq > lastBurstRef.current) {
      lastBurstRef.current = sparkleBurstSeq;
      burstTriggerRef.current?.();
    }
  }, [sparkleBurstSeq]);

  const palette = MOOD_PALETTES[mood] || MOOD_PALETTES['thanksgiving-gold'];

  useEffect(() => {
    if (quality === 'lite' || mood === 'minimal-clean') return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality === 'ultra',
        alpha: transparent,
        powerPreference: quality === 'ultra' ? 'high-performance' : 'low-power',
      });
    } catch {
      return;
    }

    const dpr = quality === 'ultra' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.1,
      100
    );
    camera.position.z = 8;

    // 1. Fullscreen Volumetric Aurora Shader Plane (skipped when transparent overlay mode)
    let auroraUniforms: Record<string, THREE.IUniform> | null = null;
    if (!transparent) {
      auroraUniforms = {
        uTime: { value: 0 },
        uBgA: { value: new THREE.Color(palette.bgA) },
        uBgB: { value: new THREE.Color(palette.bgB) },
        uGlowA: { value: new THREE.Color(palette.glowA) },
        uGlowB: { value: new THREE.Color(palette.glowB) },
      };
      const bgMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          vertexShader: AURORA_VERT,
          fragmentShader: AURORA_FRAG,
          uniforms: auroraUniforms,
          depthWrite: false,
          depthTest: false,
        })
      );
      bgMesh.renderOrder = -10;
      scene.add(bgMesh);
    }

    // 2. Floating 3D Depth-of-Field Golden Embers & Bokeh Motes
    const moteCount = quality === 'ultra' ? 180 : 95;
    const motePositions = new Float32Array(moteCount * 3);
    const motePhases = new Float32Array(moteCount);
    const moteSizes = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 16;
      motePositions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 5;
      motePhases[i] = Math.random() * Math.PI * 2;
      moteSizes[i] = 14 + Math.random() * 28;
    }

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
    moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSizes, 1));

    const moteUniforms = {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(palette.particleA) },
      uColorB: { value: new THREE.Color(palette.particleB) },
    };

    const moteMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: moteUniforms,
      vertexShader: `
        attribute float aPhase;
        attribute float aSize;
        varying float vTwinkle;
        varying float vMix;
        uniform float uTime;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * 0.24 + 5.0, 10.0) - 5.0;
          p.x += sin(uTime * 0.5 + aPhase) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * (6.0 / -mv.z);
          vTwinkle = 0.42 + 0.58 * sin(uTime * 1.9 + aPhase * 3.0);
          vMix = fract(aPhase);
        }
      `,
      fragmentShader: `
        precision mediump float;
        varying float vTwinkle;
        varying float vMix;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 2.2);
          vec3 c = mix(uColorA, uColorB, vMix);
          gl_FragColor = vec4(c, glow * vTwinkle * 0.62);
        }
      `,
    });

    const motes = new THREE.Points(moteGeo, moteMat);
    if (!transparent) {
      scene.add(motes);
    }

    // 3. On-Demand 3D Celebration Golden Sparkle Burst (for Year-End Party Awards & 00:00!)
    const burstCount = quality === 'ultra' ? 220 : 120;
    const burstPos = new Float32Array(burstCount * 3);
    const burstVel = new Float32Array(burstCount * 3);
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));

    const burstMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uAlpha: { value: 0 },
      },
      vertexShader: `
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 36.0 * (5.5 / max(1.0, -mv.z));
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uAlpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          // 4-point diamond star glint
          float core = pow(1.0 - d * 2.0, 2.4);
          float crossStar = exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 5.0);
          float intensity = min(1.0, core + crossStar * 0.75);
          vec3 gold = mix(vec3(1.0, 0.84, 0.42), vec3(1.0, 0.99, 0.92), core);
          gl_FragColor = vec4(gold, intensity * uAlpha);
        }
      `,
    });

    const burstPoints = new THREE.Points(burstGeo, burstMat);
    scene.add(burstPoints);

    let burstLife = 0;
    burstTriggerRef.current = () => {
      burstLife = 1.0;
      for (let i = 0; i < burstCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 2.6 + Math.random() * 5.8;
        burstPos[i * 3] = (Math.random() - 0.5) * 0.8;
        burstPos[i * 3 + 1] = -0.6 + (Math.random() - 0.5) * 0.6;
        burstPos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
        burstVel[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        burstVel[i * 3 + 1] = Math.abs(Math.cos(phi)) * speed * 0.95 + 1.4;
        burstVel[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed * 0.5;
      }
      burstGeo.attributes.position.needsUpdate = true;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    let rafId = 0;
    let lastRenderMs = 0;
    const clock = new THREE.Clock();

    const animate = (nowMs = 0) => {
      rafId = requestAnimationFrame(animate);
      // Pause completely when tab is backgrounded & cap to 24 FPS so OBS keeps full GPU headroom
      if (document.hidden || nowMs - lastRenderMs < 42) return;
      lastRenderMs = nowMs;
      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      if (auroraUniforms) {
        auroraUniforms.uTime.value = elapsed;
      }
      moteUniforms.uTime.value = elapsed;

      if (burstLife > 0) {
        burstLife = Math.max(0, burstLife - dt * 0.38);
        burstMat.uniforms.uAlpha.value = Math.sin(burstLife * Math.PI);
        for (let i = 0; i < burstCount; i++) {
          burstPos[i * 3] += burstVel[i * 3] * dt;
          burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
          burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;
          burstVel[i * 3 + 1] -= 2.4 * dt; // gentle golden gravity
          burstVel[i * 3] *= 0.985;
        }
        burstGeo.attributes.position.needsUpdate = true;
      } else {
        burstMat.uniforms.uAlpha.value = 0;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      burstTriggerRef.current = null;
      moteGeo.dispose();
      moteMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      renderer.dispose();
    };
  }, [mood, quality, transparent]);

  if (transparent && (quality === 'lite' || mood === 'minimal-clean')) {
    return null;
  }

  if (quality === 'lite' || mood === 'minimal-clean') {
    return (
      <div
        className={`absolute inset-0 pointer-events-none ${className}`}
        style={{
          background: `radial-gradient(ellipse 80% 60% at 52% 16%, ${palette.glowA}38, ${palette.bgB} 55%, ${palette.bgA} 100%)`,
        }}
      />
    );
  }

  return <div ref={containerRef} className={`absolute inset-0 pointer-events-none ${className}`} />;
};
