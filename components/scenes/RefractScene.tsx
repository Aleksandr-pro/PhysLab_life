"use client";

/**
 * Реальная модель опыта лабораторной №5 (11 класс, глава 7):
 * батарея → лампочка → экран с щелью → полоска света → стеклянная
 * пластинка → чертёж с точками A, B, C, D, E, F, окружность,
 * преломлённый луч, нормаль, перпендикуляры AE и DC, n = AE/DC.
 * Сцена показывает состояние по ОТМЕЧЕННЫМ этапам (phase = 0..12).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Html, Line, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

/* ---------- Метки на чертеже ---------- */
function Tag({ position, text, color = "#0F172A" }: { position: [number, number, number]; text: string; color?: string }) {
  return (
    <Html position={position} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
      <span style={{
        background: color, color: "#fff", fontSize: 11, fontWeight: 800,
        padding: "1px 6px", borderRadius: 4, whiteSpace: "nowrap",
        boxShadow: "0 2px 6px rgba(0,0,0,.3)",
      }}>{text}</span>
    </Html>
  );
}

/* ---------- Материалы ---------- */
function useMats() {
  return useMemo(() => ({
    wood: new THREE.MeshStandardMaterial({ color: "#7A5230", roughness: 0.85, metalness: 0.05 }),
    woodDark: new THREE.MeshStandardMaterial({ color: "#5C3D24", roughness: 0.9, metalness: 0.05 }),
    paper: new THREE.MeshStandardMaterial({ color: "#F8FAFC", roughness: 0.95, metalness: 0 }),
    metal: new THREE.MeshStandardMaterial({ color: "#94A3B8", roughness: 0.32, metalness: 0.85 }),
    metalDark: new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.45, metalness: 0.7 }),
    screen: new THREE.MeshStandardMaterial({ color: "#1E293B", roughness: 0.8, metalness: 0.1 }),
    battery: new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.5, metalness: 0.55 }),
    bulbGlass: new THREE.MeshPhysicalMaterial({ color: "#FEF9C3", transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0, clearcoat: 1 }),
    bulbOn: new THREE.MeshStandardMaterial({ color: "#FEF3C7", emissive: "#FDE047", emissiveIntensity: 1.6, roughness: 0.25 }),
    bulbOff: new THREE.MeshStandardMaterial({ color: "#E2E8F0", emissive: "#000000", emissiveIntensity: 0, roughness: 0.35 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#DFF3F8", transparent: true, opacity: 0.4, roughness: 0.06, metalness: 0.05, clearcoat: 1, side: THREE.DoubleSide }),
    wireRed: new THREE.MeshStandardMaterial({ color: "#DC2626", roughness: 0.6, metalness: 0.2 }),
    wireBlack: new THREE.MeshStandardMaterial({ color: "#1E293B", roughness: 0.6, metalness: 0.2 }),
    keyLever: new THREE.MeshStandardMaterial({ color: "#F59E0B", roughness: 0.4, metalness: 0.6 }),
    ink: "#334155",
    ray: "#FDE047",
    raySoft: "#FEF3C7",
    point: "#DC2626",
    normal: "#4F46E5",
    measure: "#EA580C",
  }), []);
}
type Mats = ReturnType<typeof useMats>;

/* ---------- Провод (дротик) ---------- */
function Wire({ from, to, material }: { from: [number, number, number]; to: [number, number, number]; material: THREE.Material }) {
  const curve = useMemo(() => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const mid = a.clone().lerp(b, 0.5); mid.y = Math.min(a.y, b.y) - 0.04;
    return new THREE.QuadraticBezierCurve3(a, mid, b);
  }, [from, to]);
  return (
    <mesh material={material}>
      <tubeGeometry args={[curve, 20, 0.018, 6, false]} />
    </mesh>
  );
}

/* ---------- Стол и чертёжная бумага ---------- */
function Base({ m }: { m: Mats }) {
  return (
    <group>
      <RoundedBox args={[6.4, 0.3, 4.1]} radius={0.06} smoothness={3} position={[-0.3, -0.16, -0.1]} material={m.wood} />
      <RoundedBox args={[6.1, 0.1, 3.8]} radius={0.04} smoothness={2} position={[-0.3, -0.36, -0.1]} material={m.woodDark} />
      {/* лист белой бумаги */}
      <mesh position={[0.1, 0.01, -0.05]} rotation={[-Math.PI / 2, 0, 0]} material={m.paper}>
        <planeGeometry args={[3.5, 2.85]} />
      </mesh>
    </group>
  );
}

/* ---------- Экран с щелью ---------- */
function SlitScreen({ m, position, yaw }: { m: Mats; position: [number, number, number]; yaw: number }) {
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      {/* нижняя и верхняя панели — между ними щель */}
      <mesh position={[0, 0.26, 0]} material={m.screen}><boxGeometry args={[1.3, 0.52, 0.05]} /></mesh>
      <mesh position={[0, 0.72, 0]} material={m.screen}><boxGeometry args={[1.3, 0.36, 0.05]} /></mesh>
      {/* подставка */}
      <mesh position={[0, 0.02, 0]} material={m.metalDark}><boxGeometry args={[0.5, 0.05, 0.3]} /></mesh>
    </group>
  );
}

/* ---------- Источник: батарея, лампочка, ключ, провода ---------- */
function Circuit({ m, on, closed }: { m: Mats; on: boolean; closed: boolean }) {
  const bulb = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (bulb.current) {
      const mat = bulb.current.material as THREE.MeshStandardMaterial;
      const target = on ? 1.3 + Math.sin(s.clock.elapsedTime * 7) * 0.25 : 0;
      mat.emissiveIntensity += (target - mat.emissiveIntensity) * 0.12;
    }
  });
  const batt: [number, number, number] = [-2.7, 0.16, -1.5];
  const stand: [number, number, number] = [-1.75, 0.05, -1.95];
  const key: [number, number, number] = [-2.55, 0.05, -2.0];
  return (
    <group>
      {/* батарея аккумуляторов */}
      <RoundedBox args={[0.85, 0.32, 0.5]} radius={0.04} smoothness={2} position={batt} material={m.battery} />
      <mesh position={[-2.9, 0.34, -1.5]} material={m.metal}><cylinderGeometry args={[0.04, 0.04, 0.1, 10]} /></mesh>
      <mesh position={[-2.5, 0.34, -1.5]} material={m.metal}><cylinderGeometry args={[0.04, 0.04, 0.1, 10]} /></mesh>
      {/* лампочка на подставке */}
      <mesh position={stand} material={m.metalDark}><cylinderGeometry args={[0.16, 0.2, 0.08, 16]} /></mesh>
      <mesh position={[stand[0], 0.3, stand[2]]} material={m.metal}><cylinderGeometry args={[0.02, 0.02, 0.45, 8]} /></mesh>
      <mesh ref={bulb} position={[stand[0], 0.58, stand[2]]} material={on ? m.bulbOn : m.bulbOff}>
        <sphereGeometry args={[0.14, 20, 16]} />
      </mesh>
      {/* ключ (разомкнут / замкнут) */}
      <mesh position={key} material={m.metalDark}><boxGeometry args={[0.3, 0.06, 0.18]} /></mesh>
      <mesh position={[key[0], key[1] + 0.06, key[2]]} rotation={[0, 0, closed ? 0 : -0.7]} material={m.keyLever}>
        <boxGeometry args={[0.3, 0.03, 0.05]} />
      </mesh>
      {/* провода */}
      <Wire from={[-2.9, 0.36, -1.5]} to={[stand[0] - 0.1, 0.1, stand[2]]} material={m.wireRed} />
      <Wire from={[stand[0] + 0.1, 0.1, stand[2]]} to={[key[0] + 0.12, 0.08, key[2]]} material={m.wireBlack} />
      <Wire from={[key[0] - 0.12, 0.08, key[2]]} to={[-2.5, 0.36, -1.5]} material={m.wireBlack} />
    </group>
  );
}

/* ---------- Световой луч (полоска) ---------- */
function Beam({ points, visible, color, width = 5, opacity = 1 }: {
  points: [number, number, number][]; visible: boolean; color: string; width?: number; opacity?: number;
}) {
  if (!visible) return null;
  return (
    <group>
      <Line points={points} color={color} lineWidth={width} transparent opacity={opacity} />
      <Line points={points} color="#FFFFFF" lineWidth={Math.max(1, width - 3)} transparent opacity={opacity * 0.7} />
    </group>
  );
}

/* ---------- Основная сцена ---------- */
function Contents({ phase, reduced }: { phase: number; reduced: boolean }) {
  const m = useMats();
  const spin = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (spin.current && !reduced) spin.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.18) * 0.08;
  });

  // Геометрия опыта (честная: sin a / sin b = AE / DC ≈ 1.5)
  const A: [number, number, number] = [-0.48, 0.02, -0.57];
  const B: [number, number, number] = [0, 0.02, 0];
  const F: [number, number, number] = [0.24, 0.02, 0.5];
  const C: [number, number, number] = [0.32, 0.02, 0.68];
  const E: [number, number, number] = [0, 0.02, -0.57];
  const D: [number, number, number] = [0, 0.02, 0.68];

  const yaw = THREE.MathUtils.degToRad(40);
  const d: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)]; // направление луча
  const slit: [number, number, number] = [-0.48 - 1.35 * d[0], 0, -0.57 - 1.35 * d[2]];
  const bulbPos: [number, number, number] = [slit[0] - 0.75 * d[0], 0.58, slit[2] - 0.75 * d[2]];

  const beamOn = phase >= 3 && phase <= 5;
  const showCircuit = phase >= 1;
  const showScreen = phase >= 2;
  const showPlate = phase >= 4 && phase <= 5;
  const showDraw = phase >= 5;
  const showCircle = phase >= 7;
  const showCF = phase >= 8;
  const showNormal = phase >= 9;
  const showPerp = phase >= 10;

  const circlePts = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      pts.push([Math.cos(t) * 0.75, 0.016, Math.sin(t) * 0.75]);
    }
    return pts;
  }, []);

  const ink = m.ink;
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 7, 4]} intensity={1.6} color="#FFF7E8" />
      <directionalLight position={[-5, 3, -4]} intensity={0.5} color="#BAE6FD" />

      <group ref={spin}>
        <Base m={m} />
        {showCircuit && <Circuit m={m} on={beamOn} closed={beamOn} />}
        {showScreen && <SlitScreen m={m} position={[slit[0], 0, slit[2]]} yaw={yaw} />}

        {/* луч: лампочка → щель → к точке B (по бумаге) */}
        <Beam visible={beamOn} color={m.ray} width={6} points={[bulbPos, [slit[0], 0.14, slit[2]]]} />
        <Beam visible={beamOn} color={m.ray} width={5} points={[[slit[0], 0.03, slit[2]], B]} />

        {/* стеклянная пластинка (на столе, поперёк луча) */}
        {showPlate && (
          <mesh position={[0, 0.05, 0.25]} material={m.glass}>
            <boxGeometry args={[2.2, 0.07, 0.5]} />
          </mesh>
        )}

        {/* луч внутри пластинки и после неё */}
        <Beam visible={beamOn && showPlate} color={m.raySoft} width={4} points={[B, F]} />
        <Beam visible={beamOn && phase >= 5} color={m.raySoft} width={4} points={[F, [F[0] + 0.7 * d[0], 0.03, F[2] + 0.7 * d[2]]]} />

        {/* чертёж: контур пластинки */}
        {showDraw && (
          <Line
            color={ink} lineWidth={2}
            points={[
              [-1.1, 0.016, 0], [1.1, 0.016, 0], [1.1, 0.016, 0.5], [-1.1, 0.016, 0.5], [-1.1, 0.016, 0],
            ]}
          />
        )}

        {/* точки A, B, F (и позже C, E, D) */}
        {showDraw && (
          <>
            {([A, B, F] as [number, number, number][]).map((p, i) => (
              <mesh key={i} position={p}>
                <sphereGeometry args={[0.035, 12, 10]} />
                <meshStandardMaterial color={m.point} />
              </mesh>
            ))}
            <Tag position={[A[0] - 0.1, 0.1, A[2] - 0.12]} text="A" />
            <Tag position={[B[0] - 0.16, 0.1, B[2] - 0.06]} text="B" />
            <Tag position={[F[0] + 0.1, 0.1, F[2]]} text="F" />
          </>
        )}

        {/* окружность радиусом AB с центром B */}
        {showCircle && <Line color={m.normal} lineWidth={1.5} points={circlePts} opacity={0.75} transparent />}

        {/* преломлённый луч B → F → C */}
        {showCF && (
          <>
            <Line color={ink} lineWidth={2.5} points={[B, C]} />
            <mesh position={C}><sphereGeometry args={[0.035, 12, 10]} /><meshStandardMaterial color={m.point} /></mesh>
            <Tag position={[C[0] + 0.1, 0.1, C[2] + 0.06]} text="C" />
          </>
        )}

        {/* нормаль в точке B */}
        {showNormal && (
          <>
            <Line color={m.normal} lineWidth={2} dashSize={0.09} gapSize={0.06} points={[[0, 0.018, -0.95], [0, 0.018, 1.05]]} />
            <Tag position={[0.1, 0.1, -0.95]} text="N" color="#4F46E5" />
          </>
        )}

        {/* перпендикуляры AE и DC + метки E, D */}
        {showPerp && (
          <>
            <Line color={m.measure} lineWidth={2.5} points={[A, E]} />
            <Line color={m.measure} lineWidth={2.5} points={[C, D]} />
            <mesh position={E}><sphereGeometry args={[0.03, 12, 10]} /><meshStandardMaterial color={m.measure} /></mesh>
            <mesh position={D}><sphereGeometry args={[0.03, 12, 10]} /><meshStandardMaterial color={m.measure} /></mesh>
            <Tag position={[E[0] - 0.12, 0.1, E[2] - 0.05]} text="E" color="#EA580C" />
            <Tag position={[D[0] + 0.1, 0.1, D[2]]} text="D" color="#EA580C" />
            {/* транспортир — полукруг у нормали */}
            <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.45, 36, 0, Math.PI]} />
              <meshStandardMaterial color="#FDE68A" transparent opacity={0.45} side={THREE.DoubleSide} />
            </mesh>
          </>
        )}

        {/* итоговая формула */}
        {phase >= 11 && (
          <Tag position={[0.9, 0.5, -0.7]} text="n = AE / DC ≈ 1,5" color="#16A34A" />
        )}

        {/* три опыта — два дополнительных угла */}
        {phase >= 12 && (
          <group>
            {[0.45, 0.78].map((ang, i) => {
              const dd: [number, number, number] = [Math.sin(ang), 0, Math.cos(ang)];
              const rr = 0.75;
              return (
                <group key={i}>
                  <Line color={m.measure} lineWidth={1.5} opacity={0.55} transparent
                    points={[[0, 0.02, 0], [rr * dd[0], 0.02, rr * dd[2]]]} />
                  <Line color={m.normal} lineWidth={1.5} opacity={0.4} transparent dashSize={0.07} gapSize={0.05}
                    points={[[0, 0.019, -0.5], [0, 0.019, 0.7]]} />
                </group>
              );
            })}
            <Tag position={[-0.9, 0.45, 0.75]} text="углы 25° и 55° — три опыта" color="#EA580C" />
          </group>
        )}
      </group>
    </>
  );
}

export default function RefractScene({ phase = 0, style, className }: {
  phase?: number; style?: React.CSSProperties; className?: string;
}) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const h = () => setReduced(mq.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);
  return (
    <div className={className} style={{ width: "100%", height: "100%", background: "radial-gradient(120% 90% at 50% 10%, #172554 0%, #0B1220 55%, #070C17 100%)", ...style }}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [1.6, 3.1, 3.4], fov: 42 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <Contents phase={phase} reduced={reduced} />
        <OrbitControls
          enablePan={false} enableDamping dampingFactor={0.08}
          minDistance={2.6} maxDistance={7.5}
          minPolarAngle={0.35} maxPolarAngle={1.32}
          autoRotate={!reduced} autoRotateSpeed={0.35}
          target={[-0.2, 0, -0.1]}
        />
      </Canvas>
    </div>
  );
}
