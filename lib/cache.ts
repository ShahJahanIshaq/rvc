import { LRUCache } from "lru-cache";

const cache = new LRUCache<string, object>({
  max: 200,
});

export async function cached<T extends object>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
): Promise<T> {
  const existing = cache.get(key);

  if (existing !== undefined) {
    return existing as T;
  }

  const value = await load();
  cache.set(key, value, { ttl: ttlMs });
  return value;
}
