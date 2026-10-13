/** @type {import('next').NextConfig} */
const nextConfig = {
  // The local development overlay must not cover the restored club crest.
  devIndicators: false,
  typescript: {
    tsconfigPath: "tsconfig.conventional.json",
  },
};

export default nextConfig;
