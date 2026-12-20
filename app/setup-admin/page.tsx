import SetupForm from "./form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Первый запуск — Lab_platform",
  robots: { index: false },
};

/** SETUP_ADMIN: "secret=...;login=...;password=...;fullName=..." (Vercel env, sensitive). */
function parsePreset(raw?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (raw || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

export default function SetupPage() {
  return <SetupForm preset={parsePreset(process.env.SETUP_ADMIN)} />;
}
