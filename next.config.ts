import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { formats: ["image/avif", "image/webp"] },
  async headers() {
    // files in public keep their names, so a day of cache, then a check in the background
    const headers = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [{ source: "/models/:file*", headers }, { source: "/:file(.*\\.(?:avif|webp|jpg|png))", headers }];
  },
};
export default config;
