/** @type {import('next').NextConfig} */
const nextConfig = {
  // The local development overlay must not cover the restored club crest.
  devIndicators: false,
  // The back office reads the published data store and the update schedule from disk on the host.
  outputFileTracingIncludes: {
    "/admin/**": ["./data/public/**", "./data/thaileague/runs.jsonl", "./data/thaileague/*/manifest.json", "./.github/workflows/update-data.yml"],
    // The dream-team picture (22 Nov 2026) reads this season's squads, draws with Anuphan and renders with resvg.
    "/dream-team/og": ["./data/public/index.json", "./data/public/thaileague-*.json", "./assets/fonts/*.ttf", "./node_modules/@resvg/resvg-wasm/index_bg.wasm"],
  },
  serverExternalPackages: ["@resvg/resvg-wasm"],
  // Pages render their football from the browser's cached season; the server part (shell, session check) is reused
  // for a few minutes on revisits so moving between menu items does not wait on the server again (26 Oct).
  //
  // Fewer files per page (public launch, 23 Nov 2026): Vercel's plan counts every request (1 million a month), and a
  // first visit made 70–115 of them, 15–21 of them stylesheets and 17–22 scripts. CSS is grouped into a few shared
  // files (graph mode, an extra request priced at 200 KB of CSS a page does not use) and small script chunks are merged
  // (Turbopack: an extra request priced at 1 MB of source, chunks under 200 KB merged, at most 8 per page).
  experimental: {
    staleTimes: { dynamic: 180, static: 300 },
    turbopackChunking: { requestCost: 1000000, minChunkSize: 200000, maxChunkCountPerGroup: 8 },
  },
  typescript: {
    tsconfigPath: "tsconfig.conventional.json",
  },
};

export default nextConfig;
