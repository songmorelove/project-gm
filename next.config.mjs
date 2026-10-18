/** @type {import('next').NextConfig} */
const nextConfig = {
  // The local development overlay must not cover the restored club crest.
  devIndicators: false,
  // The back office reads the published data store and the update schedule from disk on the host.
  outputFileTracingIncludes: {
    "/admin/**": ["./data/public/**", "./data/thaileague/runs.jsonl", "./data/thaileague/*/manifest.json", "./.github/workflows/update-data.yml"],
  },
  typescript: {
    tsconfigPath: "tsconfig.conventional.json",
  },
};

export default nextConfig;
