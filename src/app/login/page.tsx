import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import { ensureAdmin } from "@/lib/seed";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MapPreview } from "@/components/map/MapPreview";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Вход" };

export default async function LoginPage() {
  await ensureAdmin();
  const user = await getUser();
  if (user) redirect(homeFor(user.role));

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-sunken lg:block">
        <div className="absolute inset-0 flex items-center justify-center p-10">
          <MapPreview region="kz" className="h-full w-full max-h-[80%]" />
        </div>
        <div className="absolute bottom-0 left-0 max-w-md border-r border-t border-line bg-surface p-7">
          <p className="text-2xl font-semibold leading-snug tracking-tight">Практические и лабораторные работы по картам</p>
          <p className="mt-2 text-sm text-muted">География, 7–11 классы. Карты мира и Казахстана, легенда, разметка и проверка учителем.</p>
        </div>
      </aside>
      <main className="flex flex-col px-5 py-5">
        <div className="flex items-center justify-between">
          <Logo size={32} />
          <ThemeToggle />
        </div>
        <div className="m-auto w-full max-w-sm py-10">
          <h1 className="mb-1 text-2xl font-semibold tracking-tight">Вход</h1>
          <p className="mb-6 text-sm text-muted">Логин и пароль выдаёт администратор школы.</p>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
