import React from 'react';
import { useBroadcastConnection } from '../lib/socket';
import { WebRtcCameraView } from '../components/WebRtcCameraView';
import { buildCameraTransform } from '../lib/cameraTransform';

interface CameraLiveRendererProps {
  /** 'active' renders whichever phone camera is selected live; '1'|'2'|'3' locks to that phone */
  slot: 'active' | '1' | '2' | '3';
}

/**
 * /camera/live and /camera/1..3/live — Watermark-Free Phone IP Camera Output (1920x1080)
 * with 0ms-delay GPU-accelerated Smooth Digital PTZ (Zoom & Pan presets).
 * Uses object-contain so feeds are never stretched or distorted.
 */
export const CameraLiveRenderer: React.FC<CameraLiveRendererProps> = ({ slot }) => {
  const { state } = useBroadcastConnection('renderer');

  if (!state || state.emergencyBlank) {
    return <div className="w-screen h-screen bg-black" />;
  }

  const camId = slot === 'active' ? state.cameras.activeId : slot;
  const cam = state.cameras.channels[camId];

  if (!cam || !cam.streamUrl.trim()) {
    return (
      <div className="w-screen h-screen bg-[#0a0a0c] text-zinc-500 flex flex-col items-center justify-center gap-1.5 text-center p-8">
        <div className="text-xl font-semibold text-zinc-400">{cam?.name || `Camera ${camId}`}</div>
        <div className="text-xs uppercase tracking-widest text-zinc-600">Standby</div>
      </div>
    );
  }

  const isWebRtc = cam.streamUrl.startsWith('webrtc://cam/');
  const isVideoFile = /\.(mp4|webm|mov|m3u8)(\?.*)?$/i.test(cam.streamUrl);
  const transform = buildCameraTransform(cam);
  const transition =
    cam.glideMs > 0 ? `transform ${cam.glideMs}ms cubic-bezier(0.25, 0.8, 0.25, 1)` : 'none';

  if (isWebRtc) {
    const targetSlot = (cam.streamUrl.replace('webrtc://cam/', '') || camId) as '1' | '2' | '3';
    return (
      <div className="w-screen h-screen bg-black overflow-hidden">
        <WebRtcCameraView
          slot={targetSlot === '2' || targetSlot === '3' ? targetSlot : '1'}
          name={cam.name}
          transform={transform}
          transition={transition}
          cam={cam}
        />
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-black overflow-hidden flex items-center justify-center">
      {isVideoFile ? (
        <video
          src={cam.streamUrl}
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-contain"
          style={{ transform, transition, willChange: 'transform' }}
        />
      ) : (
        <img
          src={cam.streamUrl}
          alt={cam.name}
          className="w-full h-full object-contain select-none"
          style={{ transform, transition, willChange: 'transform' }}
        />
      )}
    </div>
  );
};
