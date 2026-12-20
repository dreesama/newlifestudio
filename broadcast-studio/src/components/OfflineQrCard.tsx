import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface OfflineQrCardProps {
  visible: boolean;
  title: string;
  subtitle: string;
  url: string;
  position: 'bottom-right' | 'bottom-left';
}

export const OfflineQrCard: React.FC<OfflineQrCardProps> = ({
  visible,
  title,
  subtitle,
  url,
  position,
}) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    if (!visible || !url.trim()) return;
    QRCode.toString(url.trim(), {
      type: 'svg',
      margin: 1,
      width: 148,
      color: {
        dark: '#0D0B09',
        light: '#FAF5EB',
      },
    })
      .then(setSvgMarkup)
      .catch(() => setSvgMarkup(''));
  }, [visible, url]);

  if (!visible || !svgMarkup) return null;

  const posClass =
    position === 'bottom-left' ? 'left-[4.5%] bottom-[6.5%]' : 'right-[4.5%] bottom-[6.5%]';

  return (
    <div
      className={`fixed ${posClass} z-30 anim-qr-in pointer-events-none`}
    >
      <div className="flex items-center gap-4 bg-[#0f0c0a]/92 border border-[#cfaf78]/45 px-4 py-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl max-w-[400px]">
        <div
          className="w-24 h-24 shrink-0 bg-[#FAF5EB] p-1.5 ring-1 ring-[#cfaf78]/70"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#f3d29a]">
            NEW LIFE CONNECT
          </div>
          <div className="font-serif-broadcast text-xl font-bold text-[#FAF5EB] leading-tight mt-0.5">
            {title || 'Scan to Connect'}
          </div>
          {subtitle && (
            <div className="text-xs text-[#CFC2AC] mt-1 leading-snug">{subtitle}</div>
          )}
        </div>
      </div>
    </div>
  );
};
