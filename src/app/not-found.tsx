import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <Logo />
        <p className="text-muted">Страница не найдена или недоступна.</p>
        <Link href="/" className="btn">
          На главную
        </Link>
      </div>
    </main>
  );
}
