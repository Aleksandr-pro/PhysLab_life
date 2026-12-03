/** @type {import('next').NextConfig} */
const apiOrigin = process.env.PHYSICA_API_ORIGIN || "http://127.0.0.1:8787";
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/:path*` }];
  },
};
export default nextConfig;
