import {Suspense} from "react";
import OscillationLab from "@/components/OscillationLab";
export default function Page(){return <Suspense fallback={<p>Загружаем лабораторию…</p>}><OscillationLab/></Suspense>}
