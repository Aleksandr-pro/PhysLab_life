"use client";

import dynamic from "next/dynamic";
import type { SceneVariant } from "./LabScene";

const LabScene = dynamic(() => import("./LabScene"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: "radial-gradient(120% 90% at 50% 10%, #172554 0%, #0B1220 55%, #070C17 100%)",
      }}
    />
  ),
});

/** Ленивая 3D-сцена: гидратация только на клиенте, SSR-заглушка с тем же фоном. */
export default function SceneBand({ variant = "lab", loadColor, loadScale }: { variant?: SceneVariant; loadColor?: string; loadScale?: number }) {
  return <LabScene variant={variant} loadColor={loadColor} loadScale={loadScale} />;
}
