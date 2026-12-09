// Preview watak Hamid: idle → bercakap → tanggal cermin mata → senyum. Kamera orbit + push-in.
import { ThreeCanvas } from '@remotion/three';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Character, LOOKS } from './Character';
import { CinemaOverlay, ShotCamera, orbitShot, type Shot } from './Camera';

export const HamidPreview = () => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const talking = frame > 60 && frame < 110;
  const mouth = talking ? Math.abs(Math.sin(frame * 0.9)) * (0.5 + 0.5 * Math.abs(Math.sin(frame * 0.23))) : 0;
  const glassesOff = spring({ frame: frame - 115, fps, config: { damping: 200 }, durationInFrames: 45 });
  const smile = spring({ frame: frame - 150, fps, config: { damping: 200 } });
  const shot: Shot = frame < 60
    ? orbitShot([0, 1.25, 0], 7.5, 1.6, -0.7, -0.2, 0, 60, 34)
    : frame < 110
      ? { from: [1.6, 1.9, 5.6], to: [1.2, 1.85, 4.8], lookFrom: [0, 1.5, 0], lookTo: [0, 1.6, 0], fovFrom: 32, start: 60, end: 110 }
      : { from: [0.6, 1.7, 6.4], to: [0.3, 1.7, 4.4], lookFrom: [0, 1.3, 0], lookTo: [0, 1.5, 0], fovFrom: 32, start: 110, end: durationInFrames };
  const warm = interpolate(frame, [130, 180], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ background: '#05060d' }}>
      <ThreeCanvas width={width} height={height} dpr={0.4} gl={{ antialias: false }}
        style={{ imageRendering: 'pixelated' }}>
        <color attach="background" args={['#0b0d1e']} />
        <fog attach="fog" args={['#0b0d1e', 5, 14]} />
        <ShotCamera shot={shot} />
        <hemisphereLight args={['#6c7bd6', '#2a1838', 1.1]} />
        <directionalLight position={[-4, 2, 3]} intensity={0.5} color="#6a78c8" />
        <directionalLight position={[3, 5, 4]} intensity={1.6} color={warm > 0 ? '#ffd2a1' : '#bcd0ff'} />
        <directionalLight position={[-3, 3, -4]} intensity={2.2} color="#a06bff" />
        <pointLight position={[0, 3.2, 0.6]} intensity={6 + warm * 8} distance={6} color="#ffb870" />
        <Character look={LOOKS.hamid} seed="hamid" pose={{ mouth, glassesOff, smile, headPitch: -0.05 }} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[6, 10]} />
          <meshStandardMaterial color="#1c1f33" flatShading />
        </mesh>
      </ThreeCanvas>
      <CinemaOverlay />
    </AbsoluteFill>
  );
};
