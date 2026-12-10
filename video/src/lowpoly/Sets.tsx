// Set low-poly boleh guna semula. Setiap set bawa lampu, fog & latar sendiri.
// Prop umum: dim (0..1 malapkan), warm (0..1 tukar ke cahaya hangat).
import { random, useCurrentFrame } from 'remotion';
import * as THREE from 'three';

export type SetName = 'stall' | 'pelamin' | 'home' | 'dusk' | 'clinic' | 'bedroom';
export type SetMood = { dim?: number; warm?: number };

const M = ({ c, e, ei = 1, rough = 0.85 }: { c: string; e?: string; ei?: number; rough?: number }) => (
  <meshStandardMaterial color={c} flatShading roughness={rough} emissive={e ?? '#000'} emissiveIntensity={e ? ei : 0} />
);
const Box = ({ p, s, c, e, ei, r = [0, 0, 0] }: { p: [number, number, number]; s: [number, number, number]; c: string; e?: string; ei?: number; r?: [number, number, number] }) => (
  <mesh position={p} rotation={r}><boxGeometry args={s} /><M c={c} e={e} ei={ei} /></mesh>
);
const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

const Atmosphere = ({ bg, near = 6, far = 18 }: { bg: string; near?: number; far?: number }) => (
  <>
    <color attach="background" args={[bg]} />
    <fog attach="fog" args={[bg, near, far]} />
  </>
);

// Key + rim + ambient. Rim dari belakang beri garis cahaya pada watak.
const Rig = ({ keyColor, keyPos = [3, 5, 4], keyI = 1.6, rimColor = '#9a6bff', rimI = 2.2, sky = '#5c6cc8', ground = '#24142e', amb = 1, dim = 0 }: {
  keyColor: string; keyPos?: [number, number, number]; keyI?: number; rimColor?: string; rimI?: number; sky?: string; ground?: string; amb?: number; dim?: number;
}) => {
  const k = 1 - dim * 0.75;
  return (
    <>
      <hemisphereLight args={[sky, ground, amb * k]} />
      <directionalLight position={keyPos} intensity={keyI * k} color={keyColor} />
      <directionalLight position={[-3, 3, -4]} intensity={rimI * k} color={rimColor} />
      <directionalLight position={[-4, 2, 3]} intensity={0.4 * k} color="#6a78c8" />
      {/* fill depan lembut supaya muka bawah tak hitam */}
      <directionalLight position={[0.5, 1.2, 6]} intensity={0.7 * k} color={keyColor} />
    </>
  );
};

// Lantai jubin kaki lima
const Tiles = ({ c1, c2, size = 12 }: { c1: string; c2: string; size?: number }) => {
  const tiles = [];
  for (let x = -size / 2; x < size / 2; x++)
    for (let z = -size / 2; z < size / 2; z++)
      tiles.push(<Box key={`${x}_${z}`} p={[x + 0.5, -0.05, z + 0.5]} s={[0.98, 0.1, 0.98]} c={(x + z) % 2 === 0 ? c1 : c2} />);
  return <>{tiles}</>;
};

// Paket tisu (kotak kecil warna pastel)
export const TissuePack = ({ p, r = [0, 0, 0], c = '#f4f1ea' }: { p: [number, number, number]; r?: [number, number, number]; c?: string }) => (
  <group position={p} rotation={r}>
    <Box p={[0, 0, 0]} s={[0.26, 0.09, 0.16]} c={c} />
    <Box p={[0, 0.047, 0]} s={[0.12, 0.01, 0.05]} c="#8fb9e0" />
  </group>
);
const PACK_COLORS = ['#f4f1ea', '#f7d6e0', '#d7ecf7', '#e8f4d8'];

// Fizik ringkas: jatuh dengan graviti, lantun & geseran. t = saat sejak ditolak
export const fall = (t: number, from: [number, number, number], vel: [number, number, number], floor = 0.05) => {
  if (t <= 0) return { p: from, r: [0, 0, 0] as [number, number, number] };
  const g = 9.8;
  let y0 = from[1], vy = vel[1], tt = t, ty = 0, bounces = 0;
  // lantunan teredam
  while (bounces < 4) {
    const disc = vy * vy + 2 * g * (y0 - floor);
    const tHit = (vy + Math.sqrt(Math.max(disc, 0))) / g;
    if (tt < tHit) { ty = y0 + vy * tt - 0.5 * g * tt * tt; break; }
    tt -= tHit; y0 = floor; vy = Math.abs(vy - g * tHit) * 0.35; bounces++; ty = floor;
    if (vy < 0.3) { tt = 0; break; }
  }
  const slide = Math.min(t, 0.9);
  const drag = slide - 0.35 * slide * slide;
  const spin = Math.min(t, 0.6) * 9;
  return {
    p: [from[0] + vel[0] * drag, Math.max(ty, floor), from[2] + vel[2] * drag] as [number, number, number],
    r: [spin * 0.7, spin * 0.3, bounces > 0 ? 0.4 : spin] as [number, number, number],
  };
};

const StallTable = ({ packsFallen = 0, pushT = -1 }: { packsFallen?: number; pushT?: number }) => {
  const packs = [];
  for (let i = 0; i < 9; i++) {
    const x = -0.55 + (i % 3) * 0.32;
    const z = -0.2 + Math.floor(i / 3) * 0.2;
    const base: [number, number, number] = [x, 0.86, z];
    if (i < packsFallen && pushT >= 0) {
      const f = fall(pushT - i * 0.04, base, [0.4 + random(`v${i}`) * 0.5, 1.2, 0.8 + random(`w${i}`) * 0.8]);
      packs.push(<TissuePack key={i} p={f.p} r={f.r} c={PACK_COLORS[i % 4]} />);
    } else packs.push(<TissuePack key={i} p={base} r={[0, random(`r${i}`) * 0.4, 0]} c={PACK_COLORS[i % 4]} />);
  }
  return (
    <group>
      <Box p={[-0.25, 0.78, 0]} s={[1.3, 0.06, 0.75]} c="#6b4a32" />
      {[[-0.85, -0.3], [0.35, -0.3], [-0.85, 0.3], [0.35, 0.3]].map(([x, z], i) => (
        <Box key={i} p={[x, 0.38, z]} s={[0.06, 0.76, 0.06]} c="#4a3322" />
      ))}
      <Box p={[-0.25, 0.5, 0.36]} s={[1.3, 0.5, 0.02]} c="#8a2f35" />
      {packs}
    </group>
  );
};

const HangingBulb = ({ p, color = '#ffb46a', flicker = true, intensity = 8 }: { p: [number, number, number]; color?: string; flicker?: boolean; intensity?: number }) => {
  const frame = useCurrentFrame();
  // kelip: kebanyakan masa stabil, sekali-sekala malap mendadak
  const r = random(`fl${Math.floor(frame / 2)}`);
  const f = flicker ? (r > 0.9 ? 0.25 : r > 0.82 ? 0.6 : 1) : 1;
  return (
    <group position={p}>
      <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.008, 0.008, 1.2, 3]} /><M c="#111" /></mesh>
      <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.06, 0]}><coneGeometry args={[0.16, 0.14, 6, 1, true]} /><meshStandardMaterial color="#2a2a2a" flatShading side={THREE.DoubleSide} /></mesh>
      <mesh><icosahedronGeometry args={[0.06, 0]} /><M c={color} e={color} ei={2.5 * f} /></mesh>
      <pointLight intensity={intensity * f} distance={7} decay={1.6} color={color} />
    </group>
  );
};

const FairyLights = ({ from, to, n = 14, color = '#ffd88a', phase = 0 }: { from: [number, number, number]; to: [number, number, number]; n?: number; color?: string; phase?: number }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1);
        const sag = Math.sin(t * Math.PI) * -0.25;
        const tw = 0.6 + 0.4 * Math.sin(frame * 0.15 + i * 1.7 + phase);
        return (
          <mesh key={i} position={[from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + sag, from[2] + (to[2] - from[2]) * t]}>
            <icosahedronGeometry args={[0.035, 0]} />
            <M c={color} e={color} ei={2 * tw} />
          </mesh>
        );
      })}
    </>
  );
};

// a) Gerai tisu di kaki lima, malam
export const StallNight = ({ dim = 0, packsFallen = 0, pushT = -1 }: SetMood & { packsFallen?: number; pushT?: number }) => (
  <group>
    <Atmosphere bg="#0a0c1c" near={5} far={16} />
    <Rig keyColor="#9fb4ff" keyI={0.9} dim={dim} amb={0.9} />
    <Tiles c1="#2a2d42" c2="#23263a" />
    {/* dinding kedai + shutter */}
    <Box p={[0, 2, -1.6]} s={[12, 4.2, 0.2]} c="#2b2f4a" />
    {[-3.6, -1.2, 1.2, 3.6].map((x) => (
      <group key={x}>
        <Box p={[x, 1.4, -1.48]} s={[2.1, 2.8, 0.06]} c="#3a3f5c" />
        {Array.from({ length: 9 }, (_, i) => <Box key={i} p={[x, 0.2 + i * 0.3, -1.44]} s={[2.1, 0.03, 0.03]} c="#1d2033" />)}
      </group>
    ))}
    {/* tiang kaki lima */}
    {[-2.4, 2.4].map((x) => <Box key={x} p={[x, 1.8, 1.4]} s={[0.35, 3.6, 0.35]} c="#3a3e58" />)}
    <Box p={[0, 3.55, 0]} s={[12, 0.15, 3.4]} c="#20233a" />
    <group position={[0.2, 0, 0.1]}><StallTable packsFallen={packsFallen} pushT={pushT} /></group>
    <HangingBulb p={[-0.2, 2.35, 0.1]} intensity={9 * (1 - dim * 0.7)} />
    <HangingBulb p={[3.6, 2.6, 0.2]} color="#9fd0ff" intensity={3} />
  </group>
);

// b) Pelamin ringkas dengan lampu kecil
export const Pelamin = ({ dim = 0 }: SetMood) => (
  <group>
    <Atmosphere bg="#120c22" near={6} far={16} />
    <Rig keyColor="#d8c4ff" keyI={1.2} rimColor="#ff8ad0" dim={dim} />
    <Box p={[0, -0.05, 0]} s={[14, 0.1, 14]} c="#22183a" />
    <Box p={[0, 0.15, -0.4]} s={[4, 0.3, 2.2]} c="#e9d8c0" />
    <Box p={[0, 2.1, -1.5]} s={[4.2, 4, 0.15]} c="#5b3a6e" />
    <mesh position={[0, 2.3, -1.4]}><torusGeometry args={[1.5, 0.12, 4, 14, Math.PI]} /><M c="#e2c27a" rough={0.4} /></mesh>
    {[-0.55, 0.55].map((x) => (
      <group key={x} position={[x, 0.3, -0.6]}>
        <Box p={[0, 0.25, 0]} s={[0.8, 0.5, 0.7]} c="#d9b25c" />
        <Box p={[0, 0.9, -0.3]} s={[0.8, 1.2, 0.12]} c="#e6c26a" />
      </group>
    ))}
    {[-1.8, 1.8].map((x) => (
      <group key={x} position={[x, 0.3, -0.5]}>
        <Box p={[0, 0.5, 0]} s={[0.2, 1, 0.2]} c="#c9a24f" />
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} position={[Math.sin(i * 1.3) * 0.25, 1.1 + (i % 2) * 0.15, Math.cos(i * 1.3) * 0.2]}>
            <icosahedronGeometry args={[0.17, 0]} /><M c={i % 2 ? '#f29ab8' : '#fff0f4'} />
          </mesh>
        ))}
      </group>
    ))}
    <FairyLights from={[-2, 3.8, -1.3]} to={[2, 3.8, -1.3]} n={18} />
    <FairyLights from={[-2.1, 0.4, -1.35]} to={[-2.1, 3.8, -1.35]} n={10} phase={2} />
    <FairyLights from={[2.1, 0.4, -1.35]} to={[2.1, 3.8, -1.35]} n={10} phase={4} />
    <pointLight position={[0, 2.6, 1]} intensity={6} distance={6} color="#ffcf8a" />
  </group>
);

// c) Rumah hangat untuk montaj bahagia
export const HomeWarm = ({ dim = 0 }: SetMood) => (
  <group>
    <Atmosphere bg="#2a160c" near={7} far={18} />
    <Rig keyColor="#ffcf9a" keyI={1.8} rimColor="#ff9a5a" sky="#ffcf9a" ground="#4a2a1a" amb={1.1} dim={dim} />
    <Box p={[0, -0.05, 0]} s={[12, 0.1, 12]} c="#6b4426" />
    <Box p={[0, 2, -1.8]} s={[10, 4.2, 0.2]} c="#c98a5a" />
    <Box p={[-3, 2, 0]} s={[0.2, 4.2, 6]} c="#b97b4e" />
    {/* tingkap senja */}
    <Box p={[1.6, 2.1, -1.68]} s={[1.4, 1.2, 0.05]} c="#ffb070" e="#ff9a4a" ei={1.4} />
    <Box p={[1.6, 2.1, -1.64]} s={[0.06, 1.2, 0.05]} c="#5a3420" />
    <Box p={[1.6, 2.1, -1.64]} s={[1.4, 0.06, 0.05]} c="#5a3420" />
    {/* meja makan + cawan */}
    <Box p={[0, 0.72, 0.6]} s={[1.4, 0.06, 0.8]} c="#8a5a34" />
    <Box p={[0, 0.36, 0.6]} s={[0.12, 0.72, 0.12]} c="#6a4426" />
    {[-0.3, 0.35].map((x) => (
      <mesh key={x} position={[x, 0.82, 0.6]}><cylinderGeometry args={[0.06, 0.05, 0.12, 7]} /><M c="#f2ead8" /></mesh>
    ))}
    {/* sofa */}
    <Box p={[-1.6, 0.3, -1.1]} s={[1.8, 0.4, 0.8]} c="#9a3f3a" />
    <Box p={[-1.6, 0.75, -1.45]} s={[1.8, 0.6, 0.15]} c="#9a3f3a" />
    {/* lampu meja */}
    <group position={[-2.4, 0, -1.2]}>
      <Box p={[0, 0.3, 0]} s={[0.4, 0.6, 0.4]} c="#5a3a24" />
      <mesh position={[0, 0.85, 0]}><coneGeometry args={[0.25, 0.35, 6, 1, true]} /><meshStandardMaterial color="#ffe0a8" emissive="#ffb060" emissiveIntensity={1.5} flatShading side={THREE.DoubleSide} /></mesh>
      <pointLight position={[0, 0.8, 0]} intensity={5} distance={5} color="#ffb060" />
    </group>
    <pointLight position={[0, 2.8, 1]} intensity={7} distance={7} color="#ffc27a" />
  </group>
);

// d) Kaki lima waktu senja (babak lelaki asing)
export const DuskWalkway = ({ dim = 0 }: SetMood) => (
  <group>
    <Atmosphere bg={mix('#3a2a5a', '#06060c', dim)} near={4} far={15} />
    <Rig keyColor="#ff9a6a" keyPos={[5, 1.6, 2]} keyI={1.6} rimColor="#7a5aff" sky="#7a6ad0" ground="#2a1830" dim={dim} amb={0.8} />
    <Tiles c1="#3a3348" c2="#332c40" />
    <Box p={[0, 2, -1.6]} s={[12, 4.2, 0.2]} c="#3c3356" />
    {[-3, 0, 3].map((x) => <Box key={x} p={[x, 1.4, -1.48]} s={[2.2, 2.6, 0.06]} c="#4a4066" />)}
    {[-2.6, 2.6].map((x) => <Box key={x} p={[x, 1.8, 1.3]} s={[0.35, 3.6, 0.35]} c="#4a4060" />)}
    <Box p={[0, 3.55, 0]} s={[12, 0.15, 3.4]} c="#2a2440" />
    {/* langit senja di hujung jalan */}
    <mesh position={[0, 3, -9]}><planeGeometry args={[30, 10]} /><meshBasicMaterial color={mix('#ff9a6a', '#2a1a3a', 0.35 + dim * 0.6)} fog={false} /></mesh>
  </group>
);

// e) Bilik klinik sejuk, putih-biru
export const Clinic = ({ dim = 0 }: SetMood) => (
  <group>
    <Atmosphere bg="#b8cde0" near={7} far={20} />
    <Rig keyColor="#eaf4ff" keyPos={[0, 6, 2]} keyI={1.8} rimColor="#9fd0ff" sky="#e8f2ff" ground="#6a88a8" amb={1.3} dim={dim} />
    <Box p={[0, -0.05, 0]} s={[12, 0.1, 12]} c="#cfdde8" />
    <Box p={[0, 2, -1.8]} s={[10, 4.2, 0.2]} c="#e6eef5" />
    <Box p={[0, 0.6, -1.68]} s={[10, 1.2, 0.05]} c="#9ec2de" />
    <Box p={[-3, 2, 0]} s={[0.2, 4.2, 6]} c="#dbe6ef" />
    {/* lampu panel */}
    <Box p={[0, 3.9, 0]} s={[2, 0.05, 0.6]} c="#ffffff" e="#e8f4ff" ei={2} />
    {/* katil pesakit */}
    <Box p={[-1.6, 0.6, -0.8]} s={[1.8, 0.15, 0.8]} c="#f4f7fa" />
    <Box p={[-1.6, 0.3, -0.8]} s={[1.6, 0.5, 0.1]} c="#8aa0b4" />
    <Box p={[-2.4, 0.75, -0.8]} s={[0.3, 0.12, 0.6]} c="#ffffff" />
    {/* carta mata */}
    <Box p={[1.5, 2.2, -1.68]} s={[0.7, 1, 0.03]} c="#ffffff" />
    {[0.35, 0.2, 0.05, -0.08, -0.2, -0.3].map((y, i) => (
      <Box key={i} p={[1.5, 2.2 + y, -1.66]} s={[0.5 - i * 0.07, 0.07 - i * 0.008, 0.02]} c="#1a2030" />
    ))}
    {/* kabinet + meja doktor */}
    <Box p={[2.4, 0.7, -1.3]} s={[1, 1.4, 0.6]} c="#c7d6e3" />
    <Box p={[0.9, 0.75, 0.3]} s={[1.2, 0.06, 0.6]} c="#a9bccd" />
  </group>
);

// f) Bilik tidur waktu malam, cahaya bulan dari tingkap
export const Bedroom = ({ dim = 0, warm = 0 }: SetMood) => (
  <group>
    <Atmosphere bg={mix('#070a18', '#1a0e08', warm)} near={5} far={14} />
    <Rig keyColor={mix('#8fb0ff', '#ffc890', warm)} keyPos={[-3, 3.5, 1.5]} keyI={1.4 + warm * 0.6} rimColor={mix('#6a8aff', '#ff9a5a', warm)}
      sky={mix('#3a4a8a', '#a8704a', warm)} ground="#120a14" amb={0.7 + warm * 0.3} dim={dim} />
    <Box p={[0, -0.05, 0]} s={[12, 0.1, 12]} c="#2a2234" />
    <Box p={[0, 2, -1.8]} s={[10, 4.2, 0.2]} c="#2e3150" />
    <Box p={[-3, 2, 0]} s={[0.2, 4.2, 6]} c="#282b46" />
    {/* tingkap + bulan */}
    <group position={[-2.88, 2.1, -0.2]}>
      <Box p={[0, 0, 0]} s={[0.05, 1.3, 1.1]} c="#9fc0ff" e="#7fa8ff" ei={1.6} />
      <Box p={[0.03, 0, 0]} s={[0.05, 1.3, 0.06]} c="#1a1c2c" />
      <Box p={[0.03, 0, 0]} s={[0.05, 0.06, 1.1]} c="#1a1c2c" />
      {[-0.7, 0.7].map((z) => <Box key={z} p={[0.15, -0.1, z]} s={[0.06, 1.7, 0.35]} c="#4a3a6a" />)}
    </group>
    {/* cahaya bulan menyinar ke katil */}
    <spotLight position={[-2.6, 2.6, -0.2]} target-position={[0, 0.5, 0]} angle={0.6} penumbra={0.6} intensity={(18 - warm * 10) * (1 - dim * 0.6)} distance={9} color="#9fbaff" />
    {/* katil */}
    <Box p={[0, 0.25, -0.6]} s={[2.4, 0.5, 1.8]} c="#3a3048" />
    <Box p={[0, 0.55, -0.6]} s={[2.3, 0.12, 1.75]} c="#d8dcef" />
    <Box p={[0, 0.9, -1.55]} s={[2.4, 1.3, 0.12]} c="#4a3a58" />
    {[-0.55, 0.55].map((x) => <Box key={x} p={[x, 0.68, -1.2]} s={[0.8, 0.14, 0.4]} c="#eef0fa" />)}
    {/* lampu tidur: menyala bila warm naik */}
    <group position={[1.6, 0, -1.3]}>
      <Box p={[0, 0.3, 0]} s={[0.5, 0.6, 0.45]} c="#3a2a24" />
      <mesh position={[0, 0.85, 0]}><coneGeometry args={[0.2, 0.3, 6, 1, true]} /><meshStandardMaterial color="#ffe0a8" emissive="#ffb060" emissiveIntensity={0.2 + warm * 1.6} flatShading side={THREE.DoubleSide} /></mesh>
      <pointLight position={[0, 0.85, 0.2]} intensity={1 + warm * 9} distance={6} color="#ffb060" />
    </group>
  </group>
);

export const SetView = ({ name, ...props }: { name: SetName; packsFallen?: number; pushT?: number } & SetMood) => {
  switch (name) {
    case 'stall': return <StallNight {...props} />;
    case 'pelamin': return <Pelamin {...props} />;
    case 'home': return <HomeWarm {...props} />;
    case 'dusk': return <DuskWalkway {...props} />;
    case 'clinic': return <Clinic {...props} />;
    case 'bedroom': return <Bedroom {...props} />;
  }
};
