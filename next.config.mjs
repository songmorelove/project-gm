/** @type {import('next').NextConfig} */
const nextConfig = {
  // The local development overlay must not cover the restored club crest.
  devIndicators: false,
  // The back office reads the published data store and the update schedule from disk on the host.
  outputFileTracingIncludes: {
    "/admin/**": ["./data/public/**", "./data/thaileague/runs.jsonl", "./data/thaileague/*/manifest.json", "./.github/workflows/update-data.yml"],
  },
  // Pages render their football from the browser's cached season; the server part (shell, session check) is reused
  // for a few minutes on revisits so moving between menu items does not wait on the server again (26 Oct).
  experimental: { staleTimes: { dynamic: 180, static: 300 } },
  typescript: {
    tsconfigPath: "tsconfig.conventional.json",
  },
};

export default nextConfig;
