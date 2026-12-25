import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {};

// В `next dev` даёт доступ к биндингам Cloudflare (D1) через getCloudflareContext
initOpenNextCloudflareForDev();

export default nextConfig;
