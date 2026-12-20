import React from 'react';
import type { PptxSlideData } from '../../shared/types';

interface PptxSlideCanvasProps {
  slide: PptxSlideData;
  selectedElementId?: string | null;
  onSelectElement?: (id: string) => void;
  interactive?: boolean;
}

/**
 * Pixel-faithful 1920×1080 PPTX Slide Renderer (Canva & PowerPoint).
 * Background images and design elements remain locked untouched underneath;
 * in editor mode, clicking text boxes selects them cleanly for quick text edits.
 */
export const PptxSlideCanvas: React.FC<PptxSlideCanvasProps> = ({
  slide,
  selectedElementId = null,
  onSelectElement,
  interactive = false,
}) => {
  const bgVal = slide.backgroundColor || '#111114';
  const isGradientBg = bgVal.startsWith('linear-gradient') || bgVal.startsWith('radial-gradient');

  return (
    <div
      className="relative w-[1920px] h-[1080px] overflow-hidden select-none"
      style={isGradientBg ? { backgroundImage: bgVal } : { backgroundColor: bgVal }}
    >
      {slide.backgroundImageUrl && (
        <img
          src={slide.backgroundImageUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      {slide.elements.map((el) => {
        const isText = el.type === 'text';
        const isSelected = interactive && isText && selectedElementId === el.id;
        const transform = el.rotation ? `rotate(${el.rotation}deg)` : undefined;

        const baseStyle: React.CSSProperties = {
          position: 'absolute',
          left: `${el.x}%`,
          top: `${el.y}%`,
          width: `${el.w}%`,
          height: `${el.h}%`,
          boxSizing: 'border-box',
          opacity: el.opacity ?? 1,
          transform,
          transformOrigin: 'center center',
        };

        // Non-text elements (Canva photos, overlays, dividers) stay untouched & locked in place
        if (el.type === 'image' && el.imageUrl) {
          return (
            <img
              key={el.id}
              src={el.imageUrl}
              alt=""
              className="pointer-events-none"
              style={{
                ...baseStyle,
                objectFit: el.objectFit || 'cover',
              }}
            />
          );
        }

        if (el.type === 'shape') {
          const shapeBg = el.backgroundColor || 'rgba(255,255,255,0.1)';
          const shapeGrad =
            shapeBg.startsWith('linear-gradient') || shapeBg.startsWith('radial-gradient');
          return (
            <div
              key={el.id}
              className="pointer-events-none"
              style={{
                ...baseStyle,
                ...(shapeGrad ? { backgroundImage: shapeBg } : { backgroundColor: shapeBg }),
                borderRadius: el.borderRadius !== undefined ? `${el.borderRadius}px` : undefined,
              }}
            />
          );
        }

        const justifyContent =
          el.valign === 'middle' ? 'center' : el.valign === 'bottom' ? 'flex-end' : 'flex-start';
        const txtBg = el.backgroundColor || 'transparent';
        const hasVisibleBg = Boolean(el.backgroundColor && el.backgroundColor !== 'transparent');
        const txtGrad =
          txtBg.startsWith('linear-gradient') || txtBg.startsWith('radial-gradient');

        return (
          <div
            key={el.id}
            onClick={interactive ? () => onSelectElement?.(el.id) : undefined}
            style={{
              ...baseStyle,
              pointerEvents: interactive ? 'auto' : 'none',
              cursor: interactive ? 'pointer' : 'default',
              outline: isSelected
                ? '3px solid #E5C78E'
                : interactive
                  ? '1px dashed rgba(255,255,255,0.22)'
                  : 'none',
              outlineOffset: '6px',
              ...(txtGrad ? { backgroundImage: txtBg } : { backgroundColor: txtBg }),
              color: el.color || '#FFFFFF',
              fontFamily: el.fontFamily || 'Arial, Helvetica, sans-serif',
              fontSize: `${el.fontSize || 54}px`,
              fontWeight: el.fontWeight === 'bold' ? 700 : 400,
              fontStyle: el.fontStyle === 'italic' ? 'italic' : 'normal',
              textAlign: el.align || 'left',
              lineHeight: el.lineHeight || 1.12,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'break-word',
              padding: hasVisibleBg ? '12px 18px' : '0px',
              borderRadius: el.borderRadius !== undefined ? `${el.borderRadius}px` : hasVisibleBg ? '8px' : undefined,
              display: 'flex',
              flexDirection: 'column',
              justifyContent,
            }}
          >
            {el.text || ''}
          </div>
        );
      })}
    </div>
  );
};
