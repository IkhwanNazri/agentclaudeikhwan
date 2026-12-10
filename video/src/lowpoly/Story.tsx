// Enjin cerita: lines.json (VO + word timestamps) → satu Sequence setiap baris → shot 3D + caption + bubble + muzik.
// Storyboard (set, watak, kamera setiap baris) dalam ./storyboard.tsx. Baris tanpa storyboard guna shot automatik.
import { EffectComposer, DepthOfField } from '@react-three/postprocessing';
import { useAudioData, visualizeAudio } from '@remotion/media-utils';
import { ThreeCanvas } from '@remotion/three';
import type { ReactNode } from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { CinemaOverlay, ShotCamera, type Shot } from './Camera';
import { SpeechBubble, WordCaptions, type Word } from './Captions';
import { STORYBOARD, autoShot } from './storyboard';

export type Line = { id: string; speaker: string; text: string; file: string; duration: number; words: Word[] };
type V3 = [number, number, number];
// debugCamera: paksa semua shot guna kamera tetap (untuk semak pose/susun atur dalam Studio)
export type StoryProps = { lines: Line[]; music: string | null; tailSec?: number; debugCamera?: { from: V3; look: V3; fov?: number } };

// Konteks yang storyboard terima untuk setiap shot
export type ShotCtx = {
  t: number;        // saat sejak shot bermula
  dur: number;      // panjang shot (saat)
  p: number;        // 0..1 kemajuan shot
  lineT: number;    // saat sejak baris bermula
  mouth: number;    // amplitud suara baris ini (0..1)
  speaker: string;
  fps: number;
};
export type ShotDef = {
  camera: (c: ShotCtx) => Shot;
  scene: (c: ShotCtx) => ReactNode;
  focus?: [number, number, number];   // titik fokus DOF
  fadeOut?: number;                  // saat fade ke hitam di hujung
  black?: boolean;                   // skrin hitam (tiada 3D)
};

const MUSIC_VOL = 0.15;
const PIXEL_DPR = 0.42; // resolusi rendah gaya PS2

export const storyFrames = (lines: Line[], fps: number, tailSec = 1) =>
  lines.reduce((s, l) => s + Math.round(l.duration * fps), 0) + Math.round(tailSec * fps);

export const Story = ({ lines, music, tailSec = 1, debugCamera }: StoryProps) => {
  const { fps } = useVideoConfig();
  let at = 0;
  const blocks = lines.map((line, i) => {
    const from = at;
    const frames = Math.round(line.duration * fps);
    at += frames;
    return { line, i, from, frames };
  });
  // masa VO bercakap (untuk auto-duck muzik)
  const speech = blocks.flatMap(({ line, from }) => line.words.length
    ? [[from / fps + line.words[0].start, from / fps + line.words[line.words.length - 1].end]]
    : [[from / fps, from / fps + line.duration]]);

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {blocks.map(({ line, i, from, frames }) => (
        <Sequence key={line.id} from={from} durationInFrames={frames} name={`${line.id} ${line.speaker}`}>
          <LineBlock line={line} index={i} frames={frames} debugCamera={debugCamera} />
        </Sequence>
      ))}
      {music && <Audio src={staticFile(music)} loop volume={(f) => duckedVolume(f / fps, speech)} />}
      <Sequence from={at}><AbsoluteFill style={{ background: '#000' }} /></Sequence>
      <CinemaOverlay />
    </AbsoluteFill>
  );
};

const duckedVolume = (sec: number, speech: number[][]) => {
  let d = Infinity;
  for (const [a, b] of speech) d = Math.min(d, sec < a ? a - sec : sec > b ? sec - b : 0);
  // licin: duck penuh semasa bercakap, pulih dalam 0.4s
  return MUSIC_VOL * interpolate(d, [0, 0.4], [0.4, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
};

const useMouth = (file: string) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const audio = useAudioData(staticFile(file));
  if (!audio) return 0;
  const amp = (f: number) => {
    const v = visualizeAudio({ fps, frame: Math.max(f, 0), audioData: audio, numberOfSamples: 16 });
    return v.slice(1, 9).reduce((a, b) => a + b, 0) / 8;
  };
  return Math.min(1, ((amp(frame) + amp(frame - 1)) / 2) * 9);
};

const LineBlock = ({ line, index, frames, debugCamera }: { line: Line; index: number; frames: number; debugCamera?: StoryProps['debugCamera'] }) => {
  const { fps } = useVideoConfig();
  const mouth = useMouth(line.file);
  const defs = STORYBOARD[line.id] ?? [autoShot(line.speaker, index)];
  const each = Math.floor(frames / defs.length);
  const isBlack = defs.every((d) => d.black);
  return (
    <AbsoluteFill>
      <Audio src={staticFile(line.file)} />
      {defs.map((def, k) => {
        const from = k * each;
        const dur = k === defs.length - 1 ? frames - from : each;
        return (
          <Sequence key={k} from={from} durationInFrames={dur} layout="none">
            <ShotView def={def} debugCamera={debugCamera} durFrames={dur} offset={from} mouth={mouth} speaker={line.speaker} fps={fps} />
          </Sequence>
        );
      })}
      {line.speaker !== 'NARATOR' && <SpeechBubble speaker={line.speaker} text={line.text} side={index % 2 ? 'right' : 'left'} />}
      <WordCaptions words={line.words} center={isBlack} />
    </AbsoluteFill>
  );
};

const ShotView = ({ def, debugCamera, durFrames, offset, mouth, speaker, fps }: { def: ShotDef; debugCamera?: StoryProps['debugCamera']; durFrames: number; offset: number; mouth: number; speaker: string; fps: number }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = frame / fps;
  const dur = durFrames / fps;
  const ctx: ShotCtx = { t, dur, p: Math.min(1, t / dur), lineT: (frame + offset) / fps, mouth, speaker, fps };
  if (def.black) return <AbsoluteFill style={{ background: '#000' }} />;
  const shot: Shot = debugCamera
    ? { from: debugCamera.from, to: debugCamera.from, lookFrom: debugCamera.look, lookTo: debugCamera.look, fovFrom: debugCamera.fov ?? 34 }
    : def.camera(ctx);
  const fade = def.fadeOut ? interpolate(t, [dur - def.fadeOut, dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} dpr={PIXEL_DPR} gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping }}
        style={{ imageRendering: 'pixelated' }}>
        <ShotCamera shot={{ ...shot, start: shot.start ?? 0, end: shot.end ?? durFrames }} />
        {def.scene(ctx)}
        <EffectComposer multisampling={0}>
          <DepthOfField target={def.focus ?? shot.lookTo} focalLength={0.05} bokehScale={3} />
        </EffectComposer>
      </ThreeCanvas>
      {fade > 0 && <AbsoluteFill style={{ background: '#000', opacity: fade }} />}
    </AbsoluteFill>
  );
};
