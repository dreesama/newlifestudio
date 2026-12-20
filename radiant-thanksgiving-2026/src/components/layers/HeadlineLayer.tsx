import React from 'react';
import { CAMPAIGN_COPY, CANVAS, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export type ScriptFontOption = 'alex' | 'greatvibes' | 'kaushan';

export interface HeadlineLayerProps {
  scriptFont?: ScriptFontOption;
  line1Progress?: number;
  line2Progress?: number;
  /** Animated -0.35..1.35 metallic light sweep across the burgundy titles (null = static) */
  shinePos?: number | null;
  /** Living overhead specular point-light X coordinate */
  specularLightX?: number;
}

/**
 * Layer 6 — 3D Sculpted Royal Deep Burgundy & Champagne-Gold Shimmer Title Lockup
 * ("2026 YEAR-END Thanksgiving")
 */
export const HeadlineLayer: React.FC<HeadlineLayerProps> = ({
  scriptFont = 'alex',
  line1Progress = 1,
  line2Progress = 1,
  shinePos = null,
  specularLightX = 960,
}) => {
  const p1 = Math.max(0, Math.min(1, line1Progress));
  const p2 = Math.max(0, Math.min(1, line2Progress));

  const activeScriptFamily =
    scriptFont === 'greatvibes'
      ? TYPOGRAPHY.scriptAlt
      : scriptFont === 'kaushan'
      ? TYPOGRAPHY.scriptBrush
      : TYPOGRAPHY.script;

  const scriptSizeMain = scriptFont === 'kaushan' ? 182 : 218;
  const scriptSizeYear = scriptFont === 'kaushan' ? 92 : 108;

  // Compute traveling diagonal metallic sheen coordinates in SVG space (x: 240..1680)
  const shineVisible = shinePos !== null && shinePos > -0.3 && shinePos < 1.3;
  const shineCx = shinePos !== null ? 220 + shinePos * 1480 : -600;

  return (
    <div className="poster-layer" data-layer="headline">
      <svg
        width={CANVAS.width}
        height={CANVAS.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        style={{ display: 'block', overflow: 'visible' }}
        role="img"
        aria-label="2026 Year-End Thanksgiving"
      >
        <defs>
          {/* 5-stop Royal Imperial Burgundy / Crimson Metallic Face */}
          <linearGradient id="nlBurgundyMetallic" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={COLORS.crimsonSpecular} />
            <stop offset="18%" stopColor={COLORS.crimsonBright} />
            <stop offset="52%" stopColor={COLORS.crimsonMid} />
            <stop offset="86%" stopColor={COLORS.crimsonDeep} />
            <stop offset="100%" stopColor="#6D0F24" />
          </linearGradient>

          {/* Rich sunlit crimson-burgundy face for sweeping brush script */}
          <linearGradient id="nlScriptBurgundy" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C42542" />
            <stop offset="48%" stopColor="#7C0E24" />
            <stop offset="100%" stopColor="#420512" />
          </linearGradient>

          {/* Traveling diagonal champagne-gold specular shimmer sweep ("shiny effect") */}
          <linearGradient
            id="heroShineGrad"
            gradientUnits="userSpaceOnUse"
            x1={shineCx - 170}
            y1={160}
            x2={shineCx + 170}
            y2={500}
          >
            <stop offset="0%" stopColor="#FFF7DC" stopOpacity="0" />
            <stop offset="38%" stopColor="#FFE69A" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="62%" stopColor="#FFE69A" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFF7DC" stopOpacity="0" />
          </linearGradient>

          {/* Real overhead 3D bevel + moving specular light glint */}
          <filter id="burgundy3dShader" x="-10%" y="-20%" width="120%" height="150%">
            <feDropShadow
              dx="0"
              dy="12"
              stdDeviation="11"
              floodColor="#240808"
              floodOpacity="0.44"
              result="shadowed"
            />
            <feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="blurAlpha" />
            <feSpecularLighting
              in="blurAlpha"
              surfaceScale="4.6"
              specularConstant="0.78"
              specularExponent="26"
              lightingColor="#FFF6D8"
              result="specOut"
            >
              <fePointLight x={specularLightX} y="60" z="280" />
            </feSpecularLighting>
            <feComposite in="specOut" in2="SourceAlpha" operator="in" result="specClip" />
            <feComposite
              in="shadowed"
              in2="specClip"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="0.68"
              k4="0"
            />
          </filter>

          <filter id="scriptDepthShader" x="-10%" y="-18%" width="120%" height="150%">
            <feDropShadow
              dx="0"
              dy="8"
              stdDeviation="8"
              floodColor="#1B0609"
              floodOpacity="0.50"
            />
          </filter>
        </defs>

        {/* 1. Giant Monumental 3D Beveled Block Display: YEAR-END */}
        <g opacity={p1} transform={`translate(0, ${(1 - p1) * 34})`}>
          <text
            x="960"
            y="401"
            textAnchor="middle"
            fontFamily={TYPOGRAPHY.displayBlock}
            fontSize="224"
            letterSpacing="5"
            fill={COLORS.crimsonExtrude}
            opacity="0.90"
          >
            {CAMPAIGN_COPY.heroBlock}
          </text>
          <text
            x="960"
            y="394"
            textAnchor="middle"
            fontFamily={TYPOGRAPHY.displayBlock}
            fontSize="224"
            letterSpacing="5"
            fill="url(#nlBurgundyMetallic)"
            filter="url(#burgundy3dShader)"
          >
            {CAMPAIGN_COPY.heroBlock}
          </text>
          {/* Live shiny light sweep masked cleanly inside YEAR-END */}
          {shineVisible && (
            <text
              x="960"
              y="394"
              textAnchor="middle"
              fontFamily={TYPOGRAPHY.displayBlock}
              fontSize="224"
              letterSpacing="5"
              fill="url(#heroShineGrad)"
              style={{ mixBlendMode: 'screen' }}
            >
              {CAMPAIGN_COPY.heroBlock}
            </text>
          )}
        </g>

        {/* 2. Lively Upper-Left Flowing Calligraphic Script: 2026 */}
        <g
          opacity={p1}
          transform={`translate(306, ${258 + (1 - p1) * 24}) rotate(-6)`}
          filter="url(#scriptDepthShader)"
        >
          <text
            x="0"
            y="0"
            textAnchor="middle"
            fontFamily={activeScriptFamily}
            fontWeight="400"
            fontSize={scriptSizeYear}
            fill="url(#nlScriptBurgundy)"
            stroke={COLORS.sunlightCream}
            strokeWidth="5.5"
            strokeLinejoin="round"
            paintOrder="stroke fill"
          >
            {CAMPAIGN_COPY.heroYear}
          </text>
        </g>

        {/* 3. Sweeping Overlapping Calligraphic Script: Thanksgiving */}
        <g
          opacity={p2}
          transform={`translate(0, ${(1 - p2) * 28})`}
          filter="url(#scriptDepthShader)"
        >
          <text
            x="960"
            y="496"
            textAnchor="middle"
            fontFamily={activeScriptFamily}
            fontWeight="400"
            fontSize={scriptSizeMain}
            fill="url(#nlScriptBurgundy)"
            stroke={COLORS.sunlightCream}
            strokeWidth="7.5"
            strokeLinejoin="round"
            paintOrder="stroke fill"
          >
            {CAMPAIGN_COPY.heroScript}
          </text>
          {/* Live shiny light sweep gliding across Thanksgiving script */}
          {shineVisible && (
            <text
              x="960"
              y="496"
              textAnchor="middle"
              fontFamily={activeScriptFamily}
              fontWeight="400"
              fontSize={scriptSizeMain}
              fill="url(#heroShineGrad)"
              style={{ mixBlendMode: 'screen' }}
            >
              {CAMPAIGN_COPY.heroScript}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
};
