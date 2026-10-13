// Optional: .openai/hosting.json currently configures no D1 binding.
// getDb() must keep its runtime missing-binding guard.
declare module 'cloudflare:workers' {
  export const env: {DB?: import('./d1.generated').D1Database};
}
