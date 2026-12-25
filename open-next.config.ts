import { defineCloudflareConfig } from "@opennextjs/cloudflare";

const config = {
  ...defineCloudflareConfig({}),
  // Next.js собирается напрямую: `npm run build` уже запускает OpenNext, без этого была бы рекурсия
  buildCommand: "npx next build",
};

export default config;
