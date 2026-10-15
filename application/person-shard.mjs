/** People are published in small files so a profile loads only its own: data/public/people-NN.json. */
export const PERSON_SHARDS = 32;
export function personShard(key) {
  let h = 0;
  for (const ch of String(key)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `people-${String(h % PERSON_SHARDS).padStart(2, '0')}.json`;
}
