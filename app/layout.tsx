import "./globals.css";
import "@fontsource-variable/nunito";
import "@fontsource-variable/manrope";
import type { Metadata } from "next";
export const metadata: Metadata = { title:"Lab_platform — интерактивная образовательная платформа", description:"Виртуальные лаборатории, задания и оценки, занятия по QR-коду: физика, химия, биология, география для 5–11 классов." };
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="ru"><body>{children}</body></html>;
}
