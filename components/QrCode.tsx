"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
export default function QrCode({value,size=180}:{value:string;size?:number}){
  const [src,setSrc]=useState("");
  useEffect(()=>{ QRCode.toDataURL(value,{width:size,margin:1,color:{dark:"#111827",light:"#ffffff"}}).then(setSrc).catch(()=>{}); },[value,size]);
  return src? <img src={src} alt={`QR ${value}`} width={size} height={size} style={{borderRadius:8,border:"1px solid var(--border)",background:"#fff"}}/> : <div style={{width:size,height:size,borderRadius:8,background:"var(--surface2)"}}/>;
}
