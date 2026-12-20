import React from 'react';
import { CAMPAIGN_COPY, CANVAS, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface SupportingStatementLayerProps {
  progress?: number;
  /** Animated -0.35..1.35 metallic gold shine sweep across THE UNSPEAKABLE GIFT (null = static) */
  shinePos?: number | null;
  specularLightX?: number;
}

export const SupportingStatementLayer: React.FC<SupportingStatementLayerProps> = ({
  progress = 1,
  shinePos = null,
  specularLightX = 960,
}) => {
  const p = Math.max(0, Math.min(1, progress));
  const shineVisible = shinePos !== null && shinePos > -0.3 && shinePos < 1.3;
  const shineCx = shinePos !== null ? 240 + shinePos * 1440 : -600;

  return (
    <div
      className="poster-layer"
      style={{
        opacity: p,
        transform: `translate3d(0, ${(1 - p) * 20}px, 0)`,
      }}
      data-layer="supporting-statement"
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 566,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span
          style={{
            fontFamily: TYPOGRAPHY.sans,
            fontWeight: 800,
            fontSize: 24,
            lineHeight: 1,
            letterSpacing: '0.38em',
            color: COLORS.sunlightGold,
            textShadow: '0 2px 12px rgba(18, 5, 9, 0.95)',
          }}
        >
          {CAMPAIGN_COPY.themeLabel}
        </span>
      </div>

      <svg
        width={CANVAS.width}
        height={138}
        viewBox={`0 0 ${CANVAS.width} 138`}
        style={{
          position: 'absolute',
          left: 0,
          top: 590,
          display: 'block',
          overflow: 'visible',
        }}
        role="img"
        aria-label={CAMPAIGN_COPY.themeTitle}
      >
        <defs>
          <linearGradient id="goldMetallicFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="28%" stopColor="#FFF7DC" />
            <stop offset="56%" stopColor="#FFE189" />
            <stop offset="82%" stopColor="#F2B43A" />
            <stop offset="100%" stopColor="#FFF0BA" />
          </linearGradient>

          <linearGradient
            id="themeShineGrad"
            gradientUnits="userSpaceOnUse"
            x1={shineCx - 150}
            y1={0}
            x2={shineCx + 150}
            y2={138}
          >
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="40%" stopColor="#FFF4CC" stopOpacity="0.32" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#FFF4CC" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <filter id="goldThemeShader" x="-8%" y="-25%" width="116%" height="165%">
            <feDropShadow
              dx="0"
              dy="6"
              stdDeviation="10"
              floodColor="#140408"
              floodOpacity="0.88"
              result="shadow"
            />
            <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="blurA" />
            <feSpecularLighting
              in="blurA"
              surfaceScale="3.2"
              specularConstant="0.88"
              specularExponent="28"
              lightingColor="#FFFFFF"
              result="spec"
            >
              <fePointLight x={specularLightX} y="-80" z="220" />
            </feSpecularLighting>
            <feComposite in="spec" in2="SourceAlpha" operator="in" result="specMask" />
            <feComposite
              in="shadow"
              in2="specMask"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="0.48"
              k4="0"
            />
          </filter>
        </defs>

        <text
          x="960"
          y="102"
          textAnchor="middle"
          fontFamily={TYPOGRAPHY.sans}
          fontWeight="900"
          fontSize="96"
          letterSpacing="3.4"
          fill="#4A2405"
          opacity="0.92"
        >
          {CAMPAIGN_COPY.themeTitle}
        </text>

        <text
          x="960"
          y="97"
          textAnchor="middle"
          fontFamily={TYPOGRAPHY.sans}
          fontWeight="900"
          fontSize="96"
          letterSpacing="3.4"
          fill="url(#goldMetallicFace)"
          filter="url(#goldThemeShader)"
        >
          {CAMPAIGN_COPY.themeTitle}
        </text>

        {/* Live liquid-gold shimmer wave gliding across THE UNSPEAKABLE GIFT */}
        {shineVisible && (
          <text
            x="960"
            y="97"
            textAnchor="middle"
            fontFamily={TYPOGRAPHY.sans}
            fontWeight="900"
            fontSize="96"
            letterSpacing="3.4"
            fill="url(#themeShineGrad)"
            style={{ mixBlendMode: 'screen' }}
          >
            {CAMPAIGN_COPY.themeTitle}
          </text>
        )}
      </svg>

      <p
        style={{
          position: 'absolute',
          left: CANVAS.safeMarginX,
          right: CANVAS.safeMarginX,
          top: 714,
          margin: 0,
          textAlign: 'center',
          fontFamily: TYPOGRAPHY.sans,
          fontStyle: 'italic',
          fontWeight: 600,
          fontSize: 29,
          lineHeight: 1.25,
          letterSpacing: '0.015em',
          color: COLORS.warmIvory,
          whiteSpace: 'nowrap',
          textShadow: '0 3px 16px rgba(16, 4, 8, 0.96)',
        }}
      >
        {CAMPAIGN_COPY.tagline}
      </p>

      <div
        style={{
          position: 'absolute',
          left: CANVAS.safeMarginX,
          right: CANVAS.safeMarginX,
          top: 768,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: TYPOGRAPHY.serifItalic,
            fontStyle: 'italic',
            fontWeight: 700,
            fontSize: 50,
            lineHeight: 1.12,
            letterSpacing: '0.01em',
            color: '#FFE699',
            whiteSpace: 'nowrap',
            textShadow:
              '0 4px 22px rgba(16, 4, 8, 0.95), 0 1px 4px rgba(16, 4, 8, 0.98)',
          }}
        >
          {CAMPAIGN_COPY.scriptureQuote}
        </p>
        <span
          style={{
            marginTop: 10,
            fontFamily: TYPOGRAPHY.sans,
            fontWeight: 800,
            fontSize: 24,
            lineHeight: 1,
            letterSpacing: '0.18em',
            color: COLORS.warmWhite,
            textShadow: '0 2px 14px rgba(16, 4, 8, 0.96)',
          }}
        >
          — {CAMPAIGN_COPY.scriptureRef} —
        </span>
      </div>
    </div>
  );
};
