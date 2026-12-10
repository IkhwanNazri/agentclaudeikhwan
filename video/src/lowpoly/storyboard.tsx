// Storyboard "Penjual Tisu Buta": shot untuk setiap id baris dalam lines.json.
// Satu baris boleh ada 1-2 shot (dibahagi sama rata). Video baru: tulis semula STORYBOARD ini
// atau biarkan kosong dan guna autoShot.
import { Easing, interpolate, spring } from 'remotion';
import { Character, HIP_Y, LOOKS, type CastName, type Look, type Pose } from './Character';
import type { Shot } from './Camera';
import { SetView } from './Sets';
import type { ShotCtx, ShotDef } from './Story';

type V3 = [number, number, number];

// DIST: pengganda jarak kamera dari titik pandang (frame menegak 9:16 perlukan jarak lebih)
const DIST = 1.75;
const away = (p: V3, look: V3): V3 => [look[0] + (p[0] - look[0]) * DIST, look[1] + (p[1] - look[1]) * DIST, look[2] + (p[2] - look[2]) * DIST];
const cam = (from: V3, to: V3, look: V3, lookTo: V3 = look, fov = 34, fovTo?: number): Shot =>
  ({ from: away(from, look), to: away(to, lookTo), lookFrom: look, lookTo, fovFrom: fov, fovTo });
const face = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);
const sp = (c: ShotCtx, atSec: number, damping = 200, dur?: number) =>
  spring({ frame: (c.t - atSec) * c.fps, fps: c.fps, config: { damping }, durationInFrames: dur ? dur * c.fps : undefined });
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
// tinggi root bila duduk atas permukaan setinggi seatY
const seat = (seatY: number) => seatY - HIP_Y + 0.06;
const SIT: Pose = { legL: 1.5, legR: 1.5, knee: 1.5 };

const Cast = ({ name, look, ...rest }: { name: CastName; look?: Partial<Look>; pose?: Pose; position?: V3; rotationY?: number }) => (
  <Character look={{ ...LOOKS[name], ...look }} seed={name} {...rest} />
);

// gelak mengejek: badan melantun, tangan menuding
const laugh = (c: ShotCtx, phase: number, point = true): Pose => {
  const b = Math.abs(Math.sin(c.t * 11 + phase));
  return {
    bounce: b * 0.6, headPitch: -0.25 + b * 0.1, mouth: 0.4 + b * 0.5, smile: 1, lean: -0.08,
    armR: point ? [1.45, 0.05] : [0.3 + b * 0.4, 0.3], armL: point ? [0.3, 0.2] : [0.6 + b * 0.3, 0.2], elbowL: 1.2,
  };
};

// kedudukan tetap
const HAMID_STALL: V3 = [0.15, 0, -0.65];
const crowd = (c: ShotCtx, mocking = true, speakerMouth = false) => {
  const target: V3 = [0.15, 1.6, -0.6];
  const people: [CastName, V3, number][] = [
    ['orang1', [-1.7, 0, 1.3], 0], ['orang2', [1.9, 0, 1.1], 1.3], ['orang3', [-2.6, 0, 0.3], 2.1],
    ['budak1', [-0.9, 0, 1.9], 0.6], ['budak2', [1.0, 0, 2.0], 2.7],
  ];
  return people.map(([n, pos, ph]) => {
    const pose = mocking ? laugh(c, ph, n !== 'orang3') : {};
    if (speakerMouth && n === 'orang1') pose.mouth = Math.max(c.mouth, 0.2);
    return <Cast key={n} name={n} position={pos} rotationY={face(pos, target)} pose={pose} />;
  });
};

// Duduk di tepi katil (x ±0.5): sudut lengan ini bawa tangan ke (0, 0.78, 0.51) — tangan bertemu di tengah
const HOLD_ARM: [number, number] = [0.7, 0.28];
const HANDS: V3 = [0, 0.8, 0.5];
const STALL_FOCUS: V3 = [0.15, 1.6, -0.6];

export const STORYBOARD: Record<string, ShotDef[]> = {
  // 1 "Semua orang gelakkan dia… tapi dia saja yang bahagia." — orbit perlahan, orang ramai ketawa, Hamid tenang
  '001': [{
    camera: (c) => cam([-3.2, 1.7, 6.2], [1.2, 1.9, 6.8], [0.1, 1.2, 0], [0.15, 1.5, -0.4], 38, 34),
    scene: (c) => (<>
      <SetView name="stall" />
      <Cast name="hamid" position={HAMID_STALL} pose={{ smile: sp(c, 1.6), headPitch: -0.05 }} />
      {crowd(c)}
    </>),
  }],
  // 2 "Hamid buta. Kerjanya jual tisu. Setiap hari, dia digelakkan."
  '002': [{
    camera: () => cam([0.9, 1.7, 2.4], [0.5, 1.75, 1.6], [0.1, 1.45, -0.4], [0.15, 1.65, -0.6], 34),
    scene: (c) => (<>
      <SetView name="stall" />
      <Cast name="hamid" position={HAMID_STALL} pose={{ armR: [0.7, 0.1], elbowR: 0.6 + Math.sin(c.t * 3) * 0.1, headPitch: 0.15 }} />
    </>),
    focus: STALL_FOCUS,
  }, {
    // budak tolak paket tisu jatuh (fizik), Hamid meraba-raba
    camera: () => cam([0.9, 1.45, 2.6], [0.7, 1.4, 2.3], [-0.2, 0.95, 0.2], [-0.2, 1.0, 0.2], 40),
    scene: (c) => {
      const push = clamp01((c.t - 0.15) / 0.35);
      const grope = clamp01((c.t - 0.7) / 0.3);
      return (<>
        <SetView name="stall" packsFallen={6} pushT={c.t - 0.4} />
        <Cast name="hamid" position={HAMID_STALL} pose={{
          lean: 0.25 * grope, headPitch: 0.3 * grope, headYaw: Math.sin(c.t * 4) * 0.3 * grope,
          armL: [0.4 + 0.9 * grope + Math.sin(c.t * 6) * 0.2 * grope, 0.3], armR: [0.4 + 0.9 * grope + Math.cos(c.t * 5) * 0.2 * grope, 0.3 + Math.sin(c.t * 4) * 0.3],
          elbowR: 0.3, elbowL: 0.3,
        }} />
        <Cast name="budak1" position={[-1.25 + push * 0.2, 0, 0.35]} rotationY={Math.PI / 2}
          pose={{ armR: [1.5 * push, 0.1], armL: [1.4 * push, 0.1], lean: 0.2 * push, smile: 1, bounce: c.t > 0.6 ? Math.abs(Math.sin(c.t * 10)) * 0.4 : 0 }} />
        <Cast name="budak2" position={[-1.9, 0, 1.1]} rotationY={2.0} pose={laugh(c, 0.4)} />
      </>);
    },
    focus: [0, 0.8, 0.3],
  }],
  // 3 PEREMPUAN "Saya ambil dua, ya."
  '003': [{
    camera: () => cam([-0.6, 1.7, 2.6], [-0.4, 1.7, 2.2], [0.6, 1.5, -0.2], [0.6, 1.55, -0.2], 36),
    scene: (c) => {
      const take = sp(c, 0.6, 30);
      return (<>
        <SetView name="stall" />
        <Cast name="hamid" position={HAMID_STALL} pose={{ headPitch: 0.05, headYaw: 0.15, smile: sp(c, 1.2) * 0.6, armR: [0.5, 0.1], elbowR: 0.8 }} />
        <Cast name="isteri" position={[1.35, 0, 0.35]} rotationY={face([1.35, 0, 0.35], HAMID_STALL)}
          pose={{ mouth: c.mouth, smile: 0.4, armR: [0.4 + take * 0.9, 0.05], elbowR: 0.3, headPitch: 0.12 }} />
      </>);
    },
    focus: [-0.1, 1.7, 1.0],
  }],
  // 4 ORANG "Dia suka kau tu! Kahwin la!" — sudut rendah antara orang ramai
  '004': [{
    camera: () => cam([-0.4, 0.75, 4.6], [-0.2, 0.85, 3.6], [-0.6, 1.5, 0.8], [-0.4, 1.55, 0.5], 42, 38),
    scene: (c) => (<>
      <SetView name="stall" />
      <Cast name="hamid" position={HAMID_STALL} pose={{ headYaw: -0.3, headPitch: -0.05 }} />
      {crowd(c, true, true)}
    </>),
    focus: [-1.7, 1.7, 1.3],
  }],
  // 5 "Semua gelak. Hamid percaya… dan dia kahwin."
  '005': [{
    camera: () => cam([0.4, 2.6, 5.5], [0.2, 2.2, 4.6], [0, 1.0, 0.5], [0, 1.2, 0.3], 40),
    scene: (c) => (<>
      <SetView name="stall" />
      <Cast name="hamid" position={HAMID_STALL} pose={{ smile: 0.6 }} />
      {crowd(c, true)}
    </>),
  }, {
    camera: () => cam([0, 1.6, 5.2], [0, 1.6, 4.0], [0, 1.4, -0.6], [0, 1.45, -0.6], 34),
    scene: (c) => (<>
      <SetView name="pelamin" />
      <Cast name="hamid" look={{ shirt: '#e8dcc0', pants: '#e8dcc0', cane: false }} position={[0.55, seat(0.8), -0.62]} pose={{ ...SIT, smile: 0.7, armL: [0.6, 0.05], elbowL: 0.8, armR: [0.6, 0.05], elbowR: 0.8 }} />
      <Cast name="isteri" look={{ kurung: '#efe2c6', tudung: '#f6d3de' }} position={[-0.55, seat(0.8), -0.62]} pose={{ ...SIT, smile: 0.8, headRoll: 0.1, armL: [0.6, 0.05], elbowL: 0.8, armR: [0.6, 0.05], elbowR: 0.8 }} />
    </>),
    focus: [0, 1.4, -0.6],
  }],
  // 6 "Hidupnya tenang. Dia tak pernah nampak ketawa orang." — montaj hangat
  '006': [{
    camera: () => cam([1.6, 1.7, 3.6], [0.9, 1.65, 3.0], [0, 1.5, 0], [0, 1.6, 0], 34),
    scene: (c) => {
      const fix = Math.sin(c.t * 3) * 0.1;
      return (<>
        <SetView name="home" />
        <Cast name="hamid" look={{ cane: false }} position={[0.35, 0, 0]} rotationY={-0.5} pose={{ smile: 1, headPitch: -0.1 }} />
        <Cast name="isteri" position={[-0.7, 0, 0.45]} rotationY={1.0}
          pose={{ smile: 1, armL: [1.35 + fix, -0.15], armR: [1.35 - fix, -0.15], elbowL: 0.9, elbowR: 0.9, headPitch: -0.15 }} />
      </>);
    },
  }, {
    camera: (c) => cam([-0.2, 1.4, 2.6], [-0.9, 1.5, 2.8], [-1.6, 0.9, -1.0], [-1.6, 1.0, -1.0], 36),
    scene: (c) => (<>
      <SetView name="home" />
      <Cast name="hamid" look={{ cane: false }} position={[-1.2, seat(0.5), -1.0]} pose={{ ...SIT, smile: 1, headRoll: -0.08 }} />
      <Cast name="isteri" position={[-2.0, seat(0.5), -1.0]} pose={{ ...SIT, smile: 1, headRoll: 0.3, lean: 0.05 }} />
    </>),
    focus: [-1.6, 1.3, -1.0],
  }],
  // 7 LELAKI "Kenapa kau kahwin dengan dia?" — kaki lima senja
  '007': [{
    camera: () => cam([-1.6, 1.7, 3.2], [-1.2, 1.7, 2.6], [0.6, 1.6, 0.2], [0.6, 1.65, 0.2], 34),
    scene: (c) => (<>
      <SetView name="dusk" />
      <Cast name="hamid" position={[-0.6, 0, 0]} rotationY={1.1} pose={{ headPitch: 0.05 }} />
      <Cast name="lelaki" position={[0.8, 0, 0.4]} rotationY={face([0.8, 0, 0.4], [-0.6, 0, 0])} pose={{ mouth: c.mouth, armL: [0.2, 0.1], armR: [0.2, 0.1] }} />
    </>),
    focus: [0.8, 1.7, 0.4],
  }],
  // 8 HAMID "Sebab dia cantik."
  '008': [{
    camera: () => cam([-0.2, 1.75, 2.8], [-0.35, 1.75, 2.3], [-0.6, 1.7, 0], [-0.6, 1.72, 0], 32),
    scene: (c) => (<>
      <SetView name="dusk" />
      <Cast name="hamid" position={[-0.6, 0, 0]} rotationY={0.7} pose={{ mouth: c.mouth, smile: 0.8 }} />
      <Cast name="lelaki" position={[0.8, 0, 0.4]} rotationY={face([0.8, 0, 0.4], [-0.6, 0, 0])} />
    </>),
    focus: [-0.6, 1.75, 0],
  }],
  // 9 LELAKI "Lebih baik kau terus buta." — push-in laju ke muka Hamid, cahaya malap
  '009': [{
    camera: (c) => cam([0.2, 1.85, 3.6], [-0.3, 1.8, 1.6], [-0.6, 1.7, 0], [-0.6, 1.8, 0], 34, 30),
    scene: (c) => (<>
      <SetView name="dusk" dim={clamp01(c.p * 1.3)} />
      <Cast name="hamid" position={[-0.6, 0, 0]} rotationY={0.7} pose={{ smile: 1 - c.p, sad: c.p, headPitch: c.p * 0.1 }} />
      <Cast name="lelaki" position={[0.8, 0, 0.4]} rotationY={face([0.8, 0, 0.4], [-0.6, 0, 0])} pose={{ mouth: c.mouth }} />
    </>),
    focus: [-0.6, 1.8, 0],
  }],
  // 10 "Hamid mula ragu." — sendirian, sudut tinggi
  '010': [{
    camera: () => cam([1.2, 3.6, 3.2], [0.9, 3.0, 2.6], [-0.6, 1.0, 0], [-0.6, 1.2, 0], 36),
    scene: (c) => (<>
      <SetView name="dusk" dim={0.75} />
      <Cast name="hamid" position={[-0.6, 0, 0]} rotationY={0.3} pose={{ sad: 1, headPitch: 0.4, lean: 0.12, armL: [0.25, 0.1] }} />
    </>),
    focus: [-0.6, 1.6, 0],
  }],
  // 11 DOKTOR "Pembedahan ni boleh pulihkan mata awak."
  '011': [{
    camera: () => cam([-2.0, 1.6, 2.4], [-1.8, 1.6, 2.0], [-0.75, 1.3, -0.1], [-0.7, 1.4, -0.1], 36),
    scene: (c) => (<>
      <SetView name="clinic" />
      <Cast name="hamid" position={[-1.4, seat(0.675), -0.5]} pose={{ ...SIT, headYaw: 0.4, sad: 0.4 }} />
      <Cast name="doktor" position={[-0.1, 0, 0.35]} rotationY={face([-0.1, 0, 0.35], [-1.4, 0, -0.5])}
        pose={{ mouth: c.mouth, armR: [0.8 + Math.sin(c.t * 2) * 0.1, 0.15], elbowR: 0.7, smile: 0.3 }} />
    </>),
    focus: [-0.1, 1.7, 0.35],
  }],
  // 12 "Malam sebelum pembedahan, isterinya genggam tangan dia." — bilik tidur, cahaya bulan
  '012': [{
    camera: () => cam([0.3, 1.5, 4.6], [0.2, 1.45, 3.8], [0, 1.1, 0], [0, 1.15, 0], 36),
    scene: (c) => (<>
      <SetView name="bedroom" />
      <Cast name="hamid" look={{ cane: false }} position={[0.5, seat(0.61), 0.12]} pose={{ ...SIT, sad: 0.5, headPitch: 0.2 }} />
      <Cast name="isteri" position={[-0.5, seat(0.61), 0.12]} pose={{ ...SIT, sad: 0.6, headYaw: 0.4 }} />
    </>),
  }, {
    // tangan isteri genggam tangan Hamid
    camera: () => cam([0.1, 1.25, 2.0], [0.05, 1.15, 1.7], [0, 0.82, 0.5], [0, 0.8, 0.5], 34),
    scene: (c) => {
      const g = sp(c, 0.1, 30);
      return (<>
        <SetView name="bedroom" />
        <Cast name="hamid" look={{ cane: false }} position={[0.5, seat(0.61), 0.12]} pose={{ ...SIT, sad: 0.5, headPitch: 0.2, armL: HOLD_ARM }} />
        <Cast name="isteri" position={[-0.5, seat(0.61), 0.12]} pose={{ ...SIT, sad: 0.6, headYaw: 0.4, armR: [0.3 + g * (HOLD_ARM[0] - 0.3), 0.08 + g * (HOLD_ARM[1] - 0.08)], elbowR: (1 - g) * 0.5 }} />
      </>);
    },
    focus: HANDS,
  }],
  // 13 ISTERI "Kalau abang nampak nanti… abang masih sayang saya?" — dekat, sebak
  '013': [{
    camera: () => cam([-1.1, 1.5, 2.6], [-0.9, 1.5, 2.2], [-0.4, 1.4, 0.1], [-0.4, 1.45, 0.1], 34),
    scene: (c) => (<>
      <SetView name="bedroom" />
      <Cast name="hamid" look={{ cane: false }} position={[0.5, seat(0.61), 0.12]} pose={{ ...SIT, headPitch: 0.1, armL: HOLD_ARM }} />
      <Cast name="isteri" position={[-0.5, seat(0.61), 0.12]} pose={{ ...SIT, mouth: c.mouth, sad: 1, headYaw: 0.45, headPitch: 0.15, armR: HOLD_ARM }} />
    </>),
    focus: [-0.5, 1.5, 0.1],
  }],
  // 14 HAMID "Aku tak perlu mata… untuk tahu siapa yang paling cantik."
  // tanggal cermin mata perlahan, senyum, genggam tangan isteri; push-in perlahan ke tangan, cahaya hangat, fade hitam
  '014': [{
    camera: (c) => cam([0.8, 1.55, 2.6], [0.08, 1.15, 1.75], [0.45, 1.5, 0.1], HANDS, 34, 32),
    scene: (c) => {
      const off = interpolate(c.t, [0.15, 2.0], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
      const hold = sp(c, 2.0, 40);
      const warm = clamp01((c.t - 0.8) / (c.dur - 1));
      return (<>
        <SetView name="bedroom" warm={warm} />
        <Cast name="hamid" look={{ cane: false }} position={[0.5, seat(0.61), 0.12]}
          pose={{ ...SIT, mouth: c.mouth, glassesOff: off, smile: sp(c, 1.0), headYaw: -0.35 * hold, armL: HOLD_ARM, elbowL: hold * 0.12 }} />
        <Cast name="isteri" position={[-0.5, seat(0.61), 0.12]}
          pose={{ ...SIT, sad: 1 - hold, smile: hold, headYaw: 0.45, headPitch: 0.1, armR: HOLD_ARM, elbowR: hold * 0.12 }} />
      </>);
    },
    focus: HANDS,
    fadeOut: 0.5,
  }],
  // 15 "Esoknya, dia batalkan pembedahan." — skrin hitam
  '015': [{ black: true, camera: () => cam([0, 0, 1], [0, 0, 1], [0, 0, 0]), scene: () => null }],
};

// Shot automatik untuk baris tanpa storyboard: watak bercakap di gerai, kamera push-in
export const autoShot = (speaker: string, index: number): ShotDef => {
  const map: Record<string, CastName> = { HAMID: 'hamid', ISTERI: 'isteri', PEREMPUAN: 'isteri', LELAKI: 'lelaki', DOKTOR: 'doktor', ORANG: 'orang1' };
  const who = map[speaker] ?? 'hamid';
  const side = index % 2 ? 1 : -1;
  return {
    camera: () => cam([side * 1.2, 1.7, 3.4], [side * 0.8, 1.7, 2.6], [0, 1.6, 0], [0, 1.65, 0], 34),
    scene: (c) => (<>
      <SetView name="stall" />
      <Cast name={who} position={[0, 0, 0]} pose={{ mouth: speaker === 'NARATOR' ? 0 : c.mouth }} />
    </>),
  };
};
