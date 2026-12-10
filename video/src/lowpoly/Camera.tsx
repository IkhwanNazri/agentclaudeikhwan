// Kamera sinematik + overlay (letterbox, grain, vignette). Boleh guna semula.
import { useThree } from '@react-three/fiber';
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from 'remotion';
import * as THREE from 'three';

type V3 = [number, number, number];
export type Shot = { from: V3; to: V3; lookFrom: V3; lookTo: V3; fovFrom?: number; fovTo?: number; start?: number; end?: number };

// Gerak kamera licin (dolly / push-in / orbit) dari frame start → end
export const ShotCamera = ({ shot }: { shot: Shot }) => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const p = interpolate(frame, [shot.start ?? 0, Math.max(shot.end ?? 1, (shot.start ?? 0) + 1)], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  });
  const lerp = (a: V3, b: V3) => a.map((v, i) => v + (b[i] - v) * p) as V3;
  // Set terus semasa render supaya setiap frame Remotion tepat (useEffect terlambat untuk still)
  camera.position.set(...lerp(shot.from, shot.to));
  camera.lookAt(...lerp(shot.lookFrom, shot.lookTo));
  camera.fov = (shot.fovFrom ?? 35) + ((shot.fovTo ?? shot.fovFrom ?? 35) - (shot.fovFrom ?? 35)) * p;
  camera.updateProjectionMatrix();
  return null;
};

// Orbit perlahan keliling satu titik
export const orbitShot = (center: V3, radius: number, height: number, a0: number, a1: number, start: number, end: number, fov = 35): Shot => ({
  from: [center[0] + Math.sin(a0) * radius, height, center[2] + Math.cos(a0) * radius],
  to: [center[0] + Math.sin(a1) * radius, height, center[2] + Math.cos(a1) * radius],
  lookFrom: center, lookTo: center, fovFrom: fov, start, end,
});

export const CinemaOverlay = ({ bar = 230, grain = 0.07, vignette = 0.75 }: { bar?: number; grain?: number; vignette?: number }) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(random(`g${frame}`) * 1000);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,${vignette}) 100%)` }} />
      <svg width="100%" height="100%" style={{ position: 'absolute', opacity: grain, mixBlendMode: 'overlay' }}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} /></filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
      {bar > 0 && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: bar, background: '#000' }} />}
      {bar > 0 && <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: bar, background: '#000' }} />}
    </AbsoluteFill>
  );
};
