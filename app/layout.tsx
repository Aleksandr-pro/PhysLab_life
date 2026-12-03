import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title:"PHYSICA — интерактивная платформа по физике", description:"Виртуальные лаборатории, занятия по QR-коду, теория и аналитика для 5–11 классов." };
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="ru"><body>{children}</body></html>;
}
