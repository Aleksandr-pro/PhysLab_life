import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextCoreWebVitals,
  // Сторонние скрипты скиллов (skills/, .taste-skill/) не являются кодом сайта
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "skills/**", ".taste-skill/**", "scripts/**", ".open-next/**", ".wrangler/**", "worker-configuration.d.ts"]),
]);
