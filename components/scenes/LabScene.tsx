"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

export type SceneVariant = "lab" | "practical" | "visualization";

/* ---------- Материалы (кэшируются) ---------- */
function useMaterials() {
  return useMemo(() => {
    const wood = new THREE.MeshStandardMaterial({ color: "#7A5230", roughness: 0.85, metalness: 0.05 });
    const woodDark = new THREE.MeshStandardMaterial({ color: "#5C3D24", roughness: 0.9, metalness: 0.05 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: "#DFF3F8", transparent: true, opacity: 0.38,
      roughness: 0.06, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06,
      side: THREE.DoubleSide,
    });
    const liquid = new THREE.MeshStandardMaterial({
      color: "#06B6D4", transparent: true, opacity: 0.88, roughness: 0.15, metalness: 0,
    });
    const liquidAmber = new THREE.MeshStandardMaterial({
      color: "#F59E0B", transparent: true, opacity: 0.9, roughness: 0.15, metalness: 0,
    });
    const metal = new THREE.MeshStandardMaterial({ color: "#94A3B8", roughness: 0.32, metalness: 0.85 });
    const metalDark = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.45, metalness: 0.7 });
    const ceramic = new THREE.MeshStandardMaterial({ color: "#F1F5F9", roughness: 0.5, metalness: 0.05 });
    const nucleus = new THREE.MeshStandardMaterial({ color: "#F97316", emissive: "#EA580C", emissiveIntensity: 0.55, roughness: 0.3 });
    const ringBlue = new THREE.MeshStandardMaterial({ color: "#4F46E5", roughness: 0.25, metalness: 0.6 });
    const ringCyan = new THREE.MeshStandardMaterial({ color: "#EA580C", roughness: 0.25, metalness: 0.6 });
    const electron = new THREE.MeshStandardMaterial({ color: "#38BDF8", emissive: "#0EA5E9", emissiveIntensity: 0.8, roughness: 0.2 });
    return { wood, woodDark, glass, liquid, liquidAmber, metal, metalDark, ceramic, nucleus, ringBlue, ringCyan, electron };
  }, []);
}
type Mats = ReturnType<typeof useMaterials>;

/* ---------- Стол ---------- */
function Desk({ m }: { m: Mats }) {
  return (
    <group>
      <RoundedBox args={[6.4, 0.34, 3.1]} radius={0.07} smoothness={3} position={[0, -0.17, 0]} material={m.wood} />
      <RoundedBox args={[6.1, 0.1, 2.8]} radius={0.04} smoothness={2} position={[0, -0.39, 0]} material={m.woodDark} />
    </group>
  );
}

/* ---------- Колба Эрленмейера ---------- */
function Flask({ m, position = [0, 0, 0] as [number, number, number], liquidLevel = 0.42 }: { m: Mats; position?: [number, number, number]; liquidLevel?: number }) {
  return (
    <group position={position}>
      {/* корпус-конус */}
      <mesh position={[0, 0.45, 0]} material={m.glass}>
        <cylinderGeometry args={[0.52, 0.26, 0.9, 28, 1, true]} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.glass}>
        <circleGeometry args={[0.26, 28]} />
      </mesh>
      {/* горлышко */}
      <mesh position={[0, 1.06, 0]} material={m.glass}>
        <cylinderGeometry args={[0.15, 0.15, 0.34, 20, 1, true]} />
      </mesh>
      <mesh position={[0, 1.24, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.glass}>
        <torusGeometry args={[0.15, 0.028, 10, 24]} />
      </mesh>
      {/* жидкость */}
      <mesh position={[0, liquidLevel * 0.45, 0]} scale={[0.97, liquidLevel, 0.97]} material={m.liquid}>
        <cylinderGeometry args={[0.5, 0.25, 0.88, 26]} />
      </mesh>
    </group>
  );
}

/* ---------- Стакан ---------- */
function Beaker({ m, position = [0, 0, 0] as [number, number, number] }: { m: Mats; position?: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]} material={m.glass}>
        <cylinderGeometry args={[0.34, 0.32, 0.6, 24, 1, true]} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.glass}>
        <circleGeometry args={[0.32, 24]} />
      </mesh>
      <mesh position={[0, 0.16, 0]} material={m.liquidAmber}>
        <cylinderGeometry args={[0.31, 0.3, 0.3, 24]} />
      </mesh>
    </group>
  );
}

/* ---------- Весы рычажные ---------- */
function Balance({ m, position = [0, 0, 0] as [number, number, number], loadColor = "#CBD5E1", loadScale = 0 }: { m: Mats; position?: [number, number, number]; loadColor?: string; loadScale?: number }) {
  const beam = useRef<THREE.Group>(null);
  const tilt = Math.min(0.06, Math.max(0, loadScale) * 0.05);
  useFrame((s) => {
    if (beam.current) beam.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.1) * 0.035 + tilt;
  });
  const loadSize = 0.16 + 0.4 * Math.min(1, Math.max(0, loadScale));
  return (
    <group position={position} scale={0.92}>
      <RoundedBox args={[1.5, 0.16, 0.8]} radius={0.05} smoothness={3} position={[0, 0.08, 0]} material={m.metalDark} />
      <mesh position={[0, 0.7, 0]} material={m.metal}>
        <cylinderGeometry args={[0.05, 0.07, 1.2, 16]} />
      </mesh>
      <group ref={beam} position={[0, 1.3, 0]}>
        <RoundedBox args={[2.1, 0.08, 0.12]} radius={0.03} smoothness={2} material={m.metal} />
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 1.0, 0, 0]}>
            <mesh position={[0, -0.24, 0]} material={m.metal}>
              <cylinderGeometry args={[0.008, 0.008, 0.42, 6]} />
            </mesh>
            <mesh position={[0, -0.47, 0]} material={m.metal}>
              <cylinderGeometry args={[0.3, 0.26, 0.05, 22]} />
            </mesh>
            {s === -1 && loadScale > 0.02 && (
              <mesh position={[0, -0.445 + loadSize / 2, 0]}>
                <boxGeometry args={[loadSize, loadSize, loadSize]} />
                <meshStandardMaterial color={loadColor} roughness={0.5} />
              </mesh>
            )}
          </group>
        ))}
      </group>
      {/* гирьки на столе */}
      <mesh position={[1.15, 0.2, 0.65]} material={m.metalDark}>
        <cylinderGeometry args={[0.12, 0.14, 0.24, 18]} />
      </mesh>
      <mesh position={[1.45, 0.15, 0.55]} material={m.metalDark}>
        <cylinderGeometry args={[0.09, 0.11, 0.18, 18]} />
      </mesh>
    </group>
  );
}

/* ---------- Маятник (практическая) ---------- */
function Pendulum({ m }: { m: Mats }) {
  const swing = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (swing.current) swing.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.6) * 0.4;
  });
  return (
    <group position={[-1.7, 0, 0.2]}>
      <RoundedBox args={[1.1, 0.14, 0.7]} radius={0.04} smoothness={2} position={[0, 0.07, 0]} material={m.woodDark} />
      <mesh position={[0, 1.2, 0]} material={m.metal}>
        <cylinderGeometry args={[0.045, 0.055, 2.3, 14]} />
      </mesh>
      <RoundedBox args={[1.5, 0.09, 0.09]} radius={0.03} smoothness={2} position={[0.65, 2.3, 0]} material={m.metal} />
      <group ref={swing} position={[1.2, 2.26, 0]}>
        <mesh position={[0, -0.75, 0]} material={m.metalDark}>
          <cylinderGeometry args={[0.012, 0.012, 1.5, 6]} />
        </mesh>
        <mesh position={[0, -1.58, 0]} castShadow material={m.metal}>
          <sphereGeometry args={[0.17, 24, 24]} />
        </mesh>
      </group>
    </group>
  );
}

/* ---------- Атом (визуализация) ---------- */
function Atom({ m }: { m: Mats }) {
  const group = useRef<THREE.Group>(null);
  const e1 = useRef<THREE.Mesh>(null);
  const e2 = useRef<THREE.Mesh>(null);
  const e3 = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (group.current) group.current.rotation.y = t * 0.18;
    if (e1.current) e1.current.position.set(Math.cos(t * 1.7) * 1.25, Math.sin(t * 1.7) * 1.25, 0);
    if (e2.current) {
      const a = t * 1.7 + 2.1;
      e2.current.position.set(Math.cos(a) * 1.25 * -0.5, Math.sin(a) * 1.25, Math.cos(a) * 1.25 * 0.87);
    }
    if (e3.current) {
      const a = t * 1.7 + 4.2;
      e3.current.position.set(Math.cos(a) * 1.25 * -0.5, Math.sin(a) * 1.25, Math.cos(a) * 1.25 * -0.87);
    }
  });
  const ringAngles: [number, number, number][] = [
    [0, 0, 0],
    [Math.PI / 3, Math.PI / 4, 0],
    [-Math.PI / 3, -Math.PI / 4, 0],
  ];
  return (
    <group position={[0, 1.5, 0]} ref={group}>
      <mesh material={m.nucleus}>
        <sphereGeometry args={[0.42, 32, 32]} />
      </mesh>
      <mesh scale={1.18}>
        <sphereGeometry args={[0.42, 24, 24]} />
        <meshBasicMaterial color="#FDBA74" transparent opacity={0.14} />
      </mesh>
      {ringAngles.map((r, i) => (
        <mesh key={i} rotation={r} material={i === 1 ? m.ringCyan : m.ringBlue}>
          <torusGeometry args={[1.25, 0.035, 12, 64]} />
        </mesh>
      ))}
      <mesh ref={e1} material={m.electron}><sphereGeometry args={[0.11, 16, 16]} /></mesh>
      <mesh ref={e2} material={m.electron}><sphereGeometry args={[0.11, 16, 16]} /></mesh>
      <mesh ref={e3} material={m.electron}><sphereGeometry args={[0.11, 16, 16]} /></mesh>
    </group>
  );
}

/* ---------- Линейка и штангенциркуль (практика) ---------- */
function Tools({ m }: { m: Mats }) {
  return (
    <group position={[1.9, 0, 0.9]} rotation={[0, -0.5, 0]}>
      <RoundedBox args={[1.7, 0.05, 0.32]} radius={0.02} smoothness={2} position={[0, 0.03, 0]} material={m.ceramic} />
      <mesh position={[0.2, 0.07, 0]} rotation={[0, 0.3, 0]} material={m.metal}>
        <boxGeometry args={[1.1, 0.035, 0.18]} />
      </mesh>
    </group>
  );
}

/* ---------- Сцена ---------- */
function SceneContents({ variant, reduced, loadColor, loadScale }: { variant: SceneVariant; reduced: boolean; loadColor?: string; loadScale?: number }) {
  const m = useMaterials();
  const spin = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (spin.current && !reduced) {
      spin.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.22) * 0.22;
    }
  });
  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 7, 4]} intensity={1.7} color="#FFF7E8" />
      <directionalLight position={[-5, 3, -4]} intensity={0.55} color="#BAE6FD" />
      <pointLight position={[0, 2.5, 2.5]} intensity={0.5} color="#67E8F9" />

      <group ref={spin}>
        <Desk m={m} />
        {variant === "lab" && (
          <>
            <Flask m={m} position={[-1.5, 0, 0.3]} />
            <Beaker m={m} position={[-0.2, 0, -0.6]} />
            <Balance m={m} position={[1.4, 0, -0.2]} loadColor={loadColor} loadScale={loadScale} />
            <Tools m={m} />
          </>
        )}
        {variant === "practical" && (
          <>
            <Pendulum m={m} />
            <Flask m={m} position={[0.6, 0, 0.5]} liquidLevel={0.3} />
            <Tools m={m} />
          </>
        )}
        {variant === "visualization" && (
          <>
            <Atom m={m} />
            <Flask m={m} position={[-1.9, 0, 0.5]} liquidLevel={0.5} />
            <Beaker m={m} position={[1.9, 0, 0.6]} />
          </>
        )}
      </group>

      <ContactShadows position={[0, -0.01, 0]} opacity={0.5} scale={9} blur={2.6} far={4} resolution={256} color="#0F172A" />
    </>
  );
}

/* ---------- Экспорт ---------- */
export default function LabScene({
  variant = "lab",
  style,
  className,
  loadColor,
  loadScale,
}: {
  variant?: SceneVariant;
  style?: React.CSSProperties;
  className?: string;
  loadColor?: string;
  loadScale?: number;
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
        camera={{ position: [0, 2.1, 6.2], fov: 38 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <SceneContents variant={variant} reduced={reduced} loadColor={loadColor} loadScale={loadScale} />
      </Canvas>
    </div>
  );
}
