// Watak low-poly gaya PS2: kepala besar, badan ringkas, primitive + flatShading.
// Rig: root > body > (head, armL, armR) + legL/legR (paha > lutut > betis).
// Setiap pivot di sendi; bahu ditutup joint cap bulat, pangkal lengan/kaki masuk dalam badan.
import { random, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';

export type Look = {
  skin: string;
  shirt: string;
  pants: string;
  shoes: string;
  hair?: string;
  darkGlasses?: boolean;
  cane?: boolean;
  tudung?: string;        // tudung menutup rambut & telinga
  kurung?: string;        // baju kurung: baju labuh + kain (warna kaki ikut kain)
  hat?: string;           // topi fedora
  coat?: string;          // kot labuh
  stethoscope?: boolean;
  blind?: boolean;        // mata tertutup lembut bila cermin mata ditanggal
  scale?: number;         // budak ≈ 0.68
  cheeks?: string;
};

export type Pose = {
  headYaw?: number; headPitch?: number; headRoll?: number;
  armL?: [number, number]; armR?: [number, number]; // [ke depan, ke luar] radian
  elbowL?: number; elbowR?: number;                 // bengkok siku (jari ke dalam)
  legL?: number; legR?: number;                     // paha ke depan
  knee?: number;                                    // bengkok lutut (duduk ≈ 1.5)
  mouth?: number;        // 0..1 amplitud audio
  smile?: number;        // 0..1
  sad?: number;          // 0..1 kening sedih
  glassesOff?: number;   // 0 = dipakai, 1 = di tangan kanan
  bounce?: number;       // lantunan gelak
  lean?: number;         // badan condong ke depan
};

export const LOOKS = {
  hamid: { skin: '#c98d68', shirt: '#2f5d9c', pants: '#2a2c38', shoes: '#1a1a1f', hair: '#16141a', darkGlasses: true, cane: true, blind: true },
  isteri: { skin: '#e2b08c', shirt: '#d9a3b8', pants: '#b98aa0', shoes: '#5a3a44', tudung: '#f2bfd0', kurung: '#c99ab2', cheeks: '#e89aa8' },
  lelaki: { skin: '#b98262', shirt: '#2b2b30', pants: '#1c1c22', shoes: '#0e0e10', coat: '#24242c', hat: '#1a1a20', hair: '#121014' },
  doktor: { skin: '#d6a07c', shirt: '#7fa6c9', pants: '#3a4252', shoes: '#22252c', coat: '#eef2f6', stethoscope: true, hair: '#2a221e' },
  orang1: { skin: '#c48a64', shirt: '#7a3b3b', pants: '#2c2a30', shoes: '#151517', hair: '#141214' },
  orang2: { skin: '#a8714f', shirt: '#4b6b3e', pants: '#3a3326', shoes: '#151517', hair: '#0f0e10' },
  orang3: { skin: '#dcae8a', shirt: '#7b6a3a', pants: '#26303a', shoes: '#151517', tudung: '#5b6f8a', kurung: '#4c5d77' },
  budak1: { skin: '#c9926c', shirt: '#d1793a', pants: '#2d3b55', shoes: '#eeeeee', hair: '#141214', scale: 0.66 },
  budak2: { skin: '#b5805c', shirt: '#3e8a8a', pants: '#3a2f2a', shoes: '#eeeeee', hair: '#141214', scale: 0.62 },
} satisfies Record<string, Look>;

export type CastName = keyof typeof LOOKS;

const Mat = ({ c, rough = 0.85, metal = 0 }: { c: string; rough?: number; metal?: number }) => (
  <meshStandardMaterial color={c} flatShading roughness={rough} metalness={metal} />
);

const HEAD_Y = 1.78;
const HEAD_R = 0.56;
const SHOULDER_Y = 1.3;
export const HIP_Y = 0.74;
const THIGH = 0.36;
const SHIN = 0.3;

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
  const blink = (t % blinkPeriod) / blinkPeriod > 0.96 ? 0.1 : 1;

  const g = Math.min(Math.max(pose.glassesOff ?? 0, 0), 1);
  const reach = Math.sin(g * Math.PI); // tangan kanan naik ke muka semasa tanggal cermin mata
  const [aLx, aLz] = pose.armL ?? [0.15, 0.12];
  const [aRx0, aRz0] = pose.armR ?? [0.1, 0.12];
  const aRx = aRx0 + reach * (2.4 - aRx0) * 0.95;
  const aRz = aRz0 - reach * 0.3;
  const eyesShown = !look.darkGlasses || g > 0.35;
  const eyeClosed = look.blind ?? false;
  const bounce = Math.abs(pose.bounce ?? 0);
  const body = look.coat ?? look.kurung ?? look.shirt;
  const sleeve = look.coat ?? look.kurung ?? look.shirt;
  const legColor = look.kurung ?? look.pants;
  const mouth = pose.mouth ?? 0;
  const smile = pose.smile ?? 0;
  const sad = pose.sad ?? 0;

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={look.scale ?? 1}>
      <group position={[0, bounce * 0.15, 0]}>
        <group position={[0, HIP_Y, 0]} rotation={[pose.lean ?? 0, 0, 0]}>
          <group position={[0, -HIP_Y, 0]}>
            {/* Badan */}
            <group scale={[1, 1 + breath * 0.02, 1 + breath * 0.03]}>
              <mesh position={[0, 1.04, 0]}>
                <cylinderGeometry args={[0.3, 0.38, 0.78, 7]} />
                <Mat c={body} />
              </mesh>
              {(look.coat || look.kurung) && (
                <mesh position={[0, 0.56, 0]}>
                  <cylinderGeometry args={[0.39, look.kurung ? 0.47 : 0.45, 0.42, 7, 1, true]} />
                  <meshStandardMaterial color={body} flatShading side={THREE.DoubleSide} roughness={0.85} />
                </mesh>
              )}
              {look.coat && (
                // kolar / baju dalam nampak di dada
                <mesh position={[0, 1.22, 0.27]} rotation={[-0.2, 0, 0]}>
                  <coneGeometry args={[0.11, 0.3, 3]} />
                  <Mat c={look.shirt} />
                </mesh>
              )}
              {look.stethoscope && (
                <group position={[0, 1.18, 0.22]}>
                  <mesh rotation={[0.35, 0, 0]}>
                    <torusGeometry args={[0.2, 0.022, 4, 10, Math.PI]} />
                    <Mat c="#3a3f4a" rough={0.3} metal={0.6} />
                  </mesh>
                  <mesh position={[0.18, -0.02, 0.06]}>
                    <cylinderGeometry args={[0.05, 0.05, 0.03, 8]} />
                    <Mat c="#b9c2cc" rough={0.2} metal={0.8} />
                  </mesh>
                </group>
              )}
              <mesh position={[0, HIP_Y, 0]}>
                <cylinderGeometry args={[0.36, 0.33, 0.18, 7]} />
                <Mat c={look.kurung ? body : look.pants} />
              </mesh>
            </group>

            {/* Kepala */}
            <group position={[0, HEAD_Y + breath * 0.012, 0]}
              rotation={[(pose.headPitch ?? 0) + Math.sin(t * 1.3) * 0.03 - reach * 0.12, (pose.headYaw ?? 0) + sway, pose.headRoll ?? 0]}>
              <mesh>
                <icosahedronGeometry args={[HEAD_R, 1]} />
                <Mat c={look.skin} />
              </mesh>
              {!look.tudung && [-1, 1].map((k) => (
                <mesh key={k} position={[k * HEAD_R * 0.97, -0.02, 0]} scale={[0.5, 1, 0.8]}>
                  <icosahedronGeometry args={[0.1, 0]} />
                  <Mat c={look.skin} />
                </mesh>
              ))}
              {look.hair && !look.tudung && (
                <mesh position={[0, 0.05, -0.03]} rotation={[-0.25, 0, 0]}>
                  <sphereGeometry args={[HEAD_R * 1.06, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
                  <Mat c={look.hair} />
                </mesh>
              )}
              {look.tudung && <Tudung color={look.tudung} />}
              {look.hat && <Hat color={look.hat} />}
              {look.cheeks && [-1, 1].map((k) => (
                <mesh key={k} position={[k * 0.27, -0.13, HEAD_R * 0.84]} scale={[1, 0.6, 0.3]}>
                  <icosahedronGeometry args={[0.07, 0]} />
                  <meshStandardMaterial color={look.cheeks} flatShading transparent opacity={0.55} />
                </mesh>
              ))}
              {/* Hidung */}
              <mesh position={[0, -0.06, HEAD_R * 0.98]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.06, 0.12, 4]} />
                <Mat c={look.skin} />
              </mesh>
              {/* Kening */}
              {[-1, 1].map((k) => (
                <mesh key={k} position={[k * 0.17, 0.2 + sad * 0.02, HEAD_R * 0.9]} rotation={[0, 0, k * (-0.05 - sad * 0.35)]}>
                  <boxGeometry args={[0.13, 0.025, 0.04]} />
                  <Mat c={look.hair ?? '#2a1e1e'} />
                </mesh>
              ))}
              {/* Mata */}
              {eyesShown && [-1, 1].map((k) => (
                <mesh key={k} position={[k * 0.17, 0.06, HEAD_R * 0.93]}
                  scale={[1, eyeClosed ? 0.22 : blink, 1]} rotation={[0, 0, eyeClosed ? k * -0.15 : 0]}>
                  <boxGeometry args={[0.11, eyeClosed ? 0.05 : 0.12, 0.04]} />
                  <Mat c="#141018" />
                </mesh>
              ))}
              {/* Mulut: kotak ikut amplitud audio, lengkung bila senyum */}
              {mouth > 0.05 || smile < 0.05 ? (
                <mesh position={[0, -0.24, HEAD_R * 0.9]} scale={[1 - mouth * 0.3, 1, 1]}>
                  <boxGeometry args={[0.16, 0.03 + mouth * 0.13, 0.05]} />
                  <Mat c="#4a1e22" />
                </mesh>
              ) : (
                <mesh position={[0, -0.2, HEAD_R * 0.9]} rotation={[0, 0, Math.PI]} scale={[1, 0.4 + smile * 0.4, 1]}>
                  <torusGeometry args={[0.07, 0.018, 3, 8, Math.PI]} />
                  <Mat c="#4a1e22" />
                </mesh>
              )}
              {look.darkGlasses && g < 0.5 && (
                <group position={[0, 0.06 + g * 0.1, HEAD_R * 0.97 + g * 0.2]}><Glasses /></group>
              )}
            </group>

            {/* Lengan: pivot bahu + joint cap bulat */}
            {[-1, 1].map((k) => {
              const isLeft = k === -1;
              const rx = isLeft ? aLx : aRx;
              const rz = isLeft ? aLz : aRz;
              const elbow = (isLeft ? pose.elbowL : pose.elbowR) ?? 0;
              return (
                <group key={k} position={[k * 0.35, SHOULDER_Y, 0]}>
                  <mesh>
                    <icosahedronGeometry args={[0.115, 1]} />
                    <Mat c={sleeve} />
                  </mesh>
                  <group rotation={[-rx, 0, 0]}>
                    <group rotation={[0, 0, isLeft ? -rz : rz]}>
                      <mesh position={[0, -0.16, 0]}>
                        <cylinderGeometry args={[0.1, 0.09, 0.34, 6]} />
                        <Mat c={sleeve} />
                      </mesh>
                      {/* siku: sfera kecil tutup sendi */}
                      <group position={[0, -0.32, 0]} rotation={[-elbow, 0, 0]}>
                        <mesh><icosahedronGeometry args={[0.09, 0]} /><Mat c={sleeve} /></mesh>
                        <mesh position={[0, -0.14, 0]}>
                          <cylinderGeometry args={[0.09, 0.08, 0.3, 6]} />
                          <Mat c={sleeve} />
                        </mesh>
                        <mesh position={[0, -0.31, 0]}>
                          <icosahedronGeometry args={[0.1, 0]} />
                          <Mat c={look.skin} />
                        </mesh>
                        {!isLeft && look.darkGlasses && g >= 0.5 && (
                          <group position={[0.02, -0.38, 0.08]} rotation={[Math.PI / 2 - 0.4, 0, 0.2]} scale={0.85}>
                            <Glasses folded={(g - 0.5) * 2} />
                          </group>
                        )}
                        {isLeft && look.cane && (
                          <group position={[0, -0.31, 0.02]} rotation={[rx + elbow - 0.15, 0, 0]}>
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
                </group>
              );
            })}
          </group>
        </group>

        {/* Kaki: pivot pinggul > lutut. Pangkal paha masuk dalam badan */}
        {[-1, 1].map((k) => {
          const r = (k === -1 ? pose.legL : pose.legR) ?? 0;
          const thick = look.kurung ? 1.25 : 1;
          return (
            <group key={k} position={[k * 0.16, HIP_Y, 0]} rotation={[-r, 0, 0]}>
              <mesh position={[0, -THIGH / 2 + 0.04, 0]}>
                <cylinderGeometry args={[0.12 * thick, 0.11 * thick, THIGH + 0.08, 6]} />
                <Mat c={legColor} />
              </mesh>
              <group position={[0, -THIGH, 0]} rotation={[pose.knee ?? 0, 0, 0]}>
                <mesh><icosahedronGeometry args={[0.11 * thick, 0]} /><Mat c={legColor} /></mesh>
                <mesh position={[0, -SHIN / 2, 0]}>
                  <cylinderGeometry args={[0.11 * thick, 0.1, SHIN, 6]} />
                  <Mat c={legColor} />
                </mesh>
                <mesh position={[0, -SHIN, 0.06]}>
                  <boxGeometry args={[0.2, 0.12, 0.32]} />
                  <Mat c={look.shoes} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>
    </group>
  );
};

const Tudung = ({ color }: { color: string }) => (
  <group>
    {/* kepala: sfera dengan bukaan muka di depan */}
    <mesh position={[0, 0.02, -0.01]}>
      <sphereGeometry args={[HEAD_R * 1.1, 10, 7, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.8]} />
      <meshStandardMaterial color={color} flatShading side={THREE.DoubleSide} roughness={0.9} />
    </mesh>
    {/* bingkai dahi */}
    <mesh position={[0, 0.3, 0.33]} rotation={[0.9, 0, 0]} scale={[1, 1, 0.6]}>
      <torusGeometry args={[0.34, 0.06, 4, 10, Math.PI]} />
      <Mat c={color} rough={0.9} />
    </mesh>
    {/* labuh ke bahu */}
    <mesh position={[0, -0.5, 0]}>
      <cylinderGeometry args={[0.42, 0.6, 0.5, 9, 1, true]} />
      <meshStandardMaterial color={color} flatShading side={THREE.DoubleSide} roughness={0.9} />
    </mesh>
    <mesh position={[0, -0.32, 0.18]} rotation={[0.4, 0, 0]}>
      <coneGeometry args={[0.3, 0.45, 5]} />
      <Mat c={color} rough={0.9} />
    </mesh>
  </group>
);

const Hat = ({ color }: { color: string }) => (
  <group position={[0, 0.36, 0]} rotation={[-0.08, 0, 0]}>
    <mesh><cylinderGeometry args={[0.78, 0.78, 0.04, 10]} /><Mat c={color} /></mesh>
    <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.4, 0.47, 0.34, 8]} /><Mat c={color} /></mesh>
    <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.475, 0.475, 0.07, 8]} /><Mat c="#5a1a1a" /></mesh>
  </group>
);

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
