import { useEffect, useRef } from 'react';
import {
  getPilotAnimationSpec,
  getPilotSpec,
  PilotAnimState,
} from '../engine/pilotAnimationLogic';
import { drawPilotPixelFrame } from '../engine/pilotSpriteFrames';

interface PilotSpriteAvatarProps {
  pilotId: string;
  animState: PilotAnimState;
  size?: number;
  fixedFrame?: number | null;
  fpsOverride?: number;
  paused?: boolean;
  includeBackdrop?: boolean;
  className?: string;
}

/**
 * Crisp 16-bit Mario Bros-style animated pixel-art pilot sprite canvas.
 * Renders cached 32x32 pixel frames with nearest-neighbor scaling.
 */
export function PilotSpriteAvatar({
  pilotId,
  animState,
  size = 44,
  fixedFrame = null,
  fpsOverride,
  paused = false,
  includeBackdrop = true,
  className = '',
}: PilotSpriteAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pilot = getPilotSpec(pilotId);
    const animSpec = getPilotAnimationSpec(animState);
    const fps = fpsOverride ?? animSpec.defaultFps;

    const draw = (frame: number) => {
      ctx.clearRect(0, 0, size, size);
      drawPilotPixelFrame(ctx, pilot, animState, frame, 0, 0, size, includeBackdrop);
    };

    if (fixedFrame !== null || paused) {
      draw(fixedFrame ?? 0);
      return;
    }

    let frame = 0;
    draw(frame);
    const intervalMs = Math.max(55, Math.round(1000 / Math.max(1, fps)));
    const timer = window.setInterval(() => {
      frame = (frame + 1) % animSpec.frameCount;
      draw(frame);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [pilotId, animState, size, fixedFrame, fpsOverride, paused, includeBackdrop]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={className}
      style={{
        imageRendering: 'pixelated',
        ...(className.includes('w-') ? {} : { width: size, height: size }),
      }}
    />
  );
}
