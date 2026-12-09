// Watak low-poly gaya PS2: kepala besar, badan ringkas, primitive + flatShading.
// Rig: root > body > (head, armL, armR, legL, legR). Setiap pivot di sendi; bahu ditutup joint cap.
import { random, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';

export type Look = {
  skin: string;
  shirt: string;
  pants: string;
  shoes: string;
  hair?: string;          // tiada = tudung/topi tutup
  darkGlasses?: boolean;
  cane?: boolean;
  tudung?: string;        // warna tudung
  hat?: string;           // warna topi
  coat?: string;          // kot labuh (lelaki asing / doktor)
  stethoscope?: boolean;
  blind?: boolean;        // mata tertutup lembut bila cermin mata ditanggal
  scale?: number;         // budak ≈ 0.7
};

export type Pose = {
  headYaw?: number; headPitch?: number; headRoll?: number;
  armL?: [number, number]; armR?: [number, number]; // [ke depan, ke sisi/luar] radian
  legL?: number; legR?: number;
  mouth?: number;        // 0..1 amplitud audio
  smile?: number;        // 0..1
  glassesOff?: number;   // 0 = dipakai, 1 = di tangan kanan
  bounce?: number;       // lantunan gelak (unit)
  lean?: number;         // badan condong ke depan
};

export const LOOKS = {
  hamid: { skin: '#c98d68', shirt: '#2f5d9c', pants: '#2a2c38', shoes: '#1a1a1f', hair: '#16141a', darkGlasses: true, cane: true, blind: true },
} satisfies Record<string, Look>;

const Mat = ({ c, rough = 0.85, metal = 0 }: { c: string; rough?: number; metal?: number }) => (
  <meshStandardMaterial color={c} flatShading roughness={rough} metalness={metal} />
);

const HEAD_Y = 1.78;
const HEAD_R = 0.56;
const SHOULDER_Y = 1.3;
const HIP_Y = 0.74;

export const Character = ({ look, pose = {}, seed = 'a', position = [0, 0, 0], rotationY = 0 }: {
  look: Look; pose?: Pose; seed?: string; position?: [number, number, number]; rotationY?: number;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps + random(seed) * 10;

  // Idle: nafas, kepala bergerak sikit, kelip mata
  const breath = Math.sin(t * 2.1) * 0.5 + 0.5;
  const sway = Math.sin(t * 0.7) * 0.05;
  const blinkPeriod = 3 + random(`${seed}b`) * 1.5;
  const bp = (t % blinkPeriod) / blinkPeriod;
  const blink = bp > 0.96 ? 0.1 : 1;

  const g = Math.min(Math.max(pose.glassesOff ?? 0, 0), 1);
  const [aLx, aLz] = pose.armL ?? [0.15, 0.12];
  // tangan kanan naik ke muka semasa tanggal cermin mata
  const reach = Math.sin(g * Math.PI);
  const [aRx0, aRz0] = pose.armR ?? [0.1, 0.12];
  const aRx = aRx0 + reach * 2.2 + g * 0.5;
  const aRz = aRz0 - reach * 0.3;
  const eyesShown = !look.darkGlasses || g > 0.35;
  const eyeClosed = look.blind ?? false;
  const s = look.scale ?? 1;
  const bounce = Math.abs(pose.bounce ?? 0);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={s}>
      <group position={[0, bounce * 0.15, 0]} rotation={[pose.lean ?? 0, 0, 0]}>
        {/* Badan */}
        <group scale={[1, 1 + breath * 0.02, 1 + breath * 0.03]}>
          <mesh position={[0, 1.04, 0]}>
            <cylinderGeometry args={[0.3, 0.38, 0.78, 7]} />
            <Mat c={look.coat ?? look.shirt} />
          </mesh>
          {look.coat && (
            <mesh position={[0, 0.62, 0]}>
              <cylinderGeometry args={[0.39, 0.44, 0.34, 7, 1, true]} />
              <meshStandardMaterial color={look.coat} flatShading side={THREE.DoubleSide} roughness={0.85} />
            </mesh>
          )}
          {look.stethoscope && (
            <mesh position={[0, 1.3, 0.12]} rotation={[1.25, 0, 0]}>
              <torusGeometry args={[0.2, 0.02, 4, 10, Math.PI * 1.4]} />
              <Mat c="#3a3f4a" rough={0.3} metal={0.6} />
            </mesh>
          )}
          {/* Pinggul — tutup pangkal kaki */}
          <mesh position={[0, HIP_Y, 0]}>
            <cylinderGeometry args={[0.36, 0.33, 0.18, 7]} />
            <Mat c={look.pants} />
          </mesh>
        </group>

        {/* Kepala */}
        <group position={[0, HEAD_Y + breath * 0.012, 0]}
          rotation={[(pose.headPitch ?? 0) + Math.sin(t * 1.3) * 0.03 - reach * 0.12, (pose.headYaw ?? 0) + sway, (pose.headRoll ?? 0)]}>
          <mesh>
            <icosahedronGeometry args={[HEAD_R, 1]} />
            <Mat c={look.skin} />
          </mesh>
          {/* Telinga */}
          {!look.tudung && [-1, 1].map((k) => (
            <mesh key={k} position={[k * HEAD_R * 0.97, -0.02, 0]} scale={[0.5, 1, 0.8]}>
              <icosahedronGeometry args={[0.1, 0]} />
              <Mat c={look.skin} />
            </mesh>
          ))}
          {/* Rambut */}
          {look.hair && !look.tudung && (
            <mesh position={[0, 0.05, -0.03]} rotation={[-0.25, 0, 0]}>
              <sphereGeometry args={[HEAD_R * 1.06, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
              <Mat c={look.hair} />
            </mesh>
          )}
          {/* Hidung */}
          <mesh position={[0, -0.06, HEAD_R * 0.98]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.06, 0.12, 4]} />
            <Mat c={look.skin} />
          </mesh>
          {/* Mata */}
          {eyesShown && [-1, 1].map((k) => (
            <mesh key={k} position={[k * 0.17, 0.06, HEAD_R * 0.93]}
              scale={[1, eyeClosed ? 0.22 : blink, 1]} rotation={[0, 0, eyeClosed ? k * -0.15 : 0]}>
              <boxGeometry args={[0.11, eyeClosed ? 0.05 : 0.12, 0.04]} />
              <Mat c="#141018" />
            </mesh>
          ))}
          {/* Mulut: kotak ikut amplitud, lengkung bila senyum */}
          {(pose.mouth ?? 0) > 0.05 || !(pose.smile) ? (
            <mesh position={[0, -0.24, HEAD_R * 0.9]} scale={[1 - (pose.mouth ?? 0) * 0.3, 1, 1]}>
              <boxGeometry args={[0.16, 0.03 + (pose.mouth ?? 0) * 0.13, 0.05]} />
              <Mat c="#4a1e22" />
            </mesh>
          ) : (
            <mesh position={[0, -0.2, HEAD_R * 0.9]} rotation={[0, 0, Math.PI]} scale={[1, 0.4 + pose.smile * 0.4, 1]}>
              <torusGeometry args={[0.07, 0.018, 3, 8, Math.PI]} />
              <Mat c="#4a1e22" />
            </mesh>
          )}
          {/* Cermin mata gelap (di muka sehingga tangan sampai) */}
          {look.darkGlasses && g < 0.5 && (
            <group position={[0, 0.06 + g * 0.1, HEAD_R * 0.97 + g * 0.2]}><Glasses /></group>
          )}
        </group>

        {/* Lengan: pivot bahu + joint cap bulat */}
        {[-1, 1].map((k) => {
          const isLeft = k === -1;
          const rx = isLeft ? aLx : aRx;
          const rz = isLeft ? aLz : aRz;
          return (
            <group key={k} position={[k * 0.35, SHOULDER_Y, 0]}>
              <mesh>
                <icosahedronGeometry args={[0.115, 1]} />
                <Mat c={look.coat ?? look.shirt} />
              </mesh>
              <group rotation={[-rx, 0, 0]}>
                <group rotation={[0, 0, isLeft ? -rz : rz]}>
                  <mesh position={[0, -0.28, 0]}>
                    <cylinderGeometry args={[0.1, 0.085, 0.6, 6]} />
                    <Mat c={look.coat ?? look.shirt} />
                  </mesh>
                  <mesh position={[0, -0.62, 0]}>
                    <icosahedronGeometry args={[0.1, 0]} />
                    <Mat c={look.skin} />
                  </mesh>
                  {!isLeft && look.darkGlasses && g >= 0.5 && (
                    <group position={[0.02, -0.7, 0.08]} rotation={[Math.PI / 2 - 0.4, 0, 0.2]} scale={0.85}><Glasses folded={(g - 0.5) * 2} /></group>
                  )}
                  {isLeft && look.cane && (
                    <group position={[0, -0.62, 0.02]} rotation={[rx - 0.15, 0, 0]}>
                      <mesh position={[0, -0.32, 0]}>
                        <cylinderGeometry args={[0.022, 0.022, 0.9, 5]} />
                        <Mat c="#e9e6dc" rough={0.5} />
                      </mesh>
                      <mesh position={[0, -0.72, 0]}>
                        <cylinderGeometry args={[0.024, 0.024, 0.12, 5]} />
                        <Mat c="#b8202a" rough={0.5} />
                      </mesh>
                    </group>
                  )}
                </group>
              </group>
            </group>
          );
        })}
      </group>

      {/* Kaki: pivot pinggul, pangkal masuk dalam badan */}
      {[-1, 1].map((k) => {
        const r = (k === -1 ? pose.legL : pose.legR) ?? 0;
        return (
          <group key={k} position={[k * 0.16, HIP_Y + bounce * 0.15, 0]} rotation={[-r, 0, 0]}>
            <mesh position={[0, -0.28, 0]}>
              <cylinderGeometry args={[0.12, 0.1, 0.66, 6]} />
              <Mat c={look.pants} />
            </mesh>
            <mesh position={[0, -0.64, 0.06]}>
              <boxGeometry args={[0.2, 0.12, 0.32]} />
              <Mat c={look.shoes} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

const Glasses = ({ folded = 0 }: { folded?: number }) => (
  <group>
    {[-1, 1].map((k) => (
      <mesh key={k} position={[k * 0.17, 0, 0]}>
        <boxGeometry args={[0.22, 0.14, 0.035]} />
        <Mat c="#08080c" rough={0.15} metal={0.7} />
      </mesh>
    ))}
    <mesh position={[0, 0.03, 0]}>
      <boxGeometry args={[0.14, 0.025, 0.03]} />
      <Mat c="#08080c" rough={0.2} metal={0.7} />
    </mesh>
    {[-1, 1].map((k) => (
      <group key={k} position={[k * 0.29, 0.03, 0]} rotation={[0, k * folded * 1.5, 0]}>
        <mesh position={[0, 0, -0.2]}>
          <boxGeometry args={[0.025, 0.025, 0.42]} />
          <Mat c="#08080c" rough={0.2} metal={0.7} />
        </mesh>
      </group>
    ))}
  </group>
);
