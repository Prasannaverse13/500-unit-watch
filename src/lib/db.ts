import "server-only";

/**
 * A tiny Redis client over Upstash's REST API (no SDK needed).
 * Env: KV_REST_API_URL + KV_REST_API_TOKEN (set by Vercel's Upstash for Redis
 * integration), or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN.
 * Without them, in development only, data lives in memory so the app still runs.
 */
export class DbConfigError extends Error {
  constructor() {
    super("Sync isn't set up on the server: connect Upstash Redis in Vercel (Storage) so KV_REST_API_URL and KV_REST_API_TOKEN exist.");
  }
}

type Cmd = (string | number)[];

const mem = new Map<string, string | Set<string>>();

function memRun(cmd: Cmd): unknown {
  const [op, key, ...rest] = cmd.map(String);
  switch (op.toUpperCase()) {
    case "GET":
      return (mem.get(key) as string | undefined) ?? null;
    case "SET":
      mem.set(key, rest[0]);
      return "OK";
    case "DEL":
      return mem.delete(key) ? 1 : 0;
    case "SADD": {
      const s = (mem.get(key) as Set<string> | undefined) ?? new Set<string>();
      rest.forEach((v) => s.add(v));
      mem.set(key, s);
      return rest.length;
    }
    case "SREM": {
      const s = mem.get(key) as Set<string> | undefined;
      rest.forEach((v) => s?.delete(v));
      return rest.length;
    }
    case "SMEMBERS":
      return [...((mem.get(key) as Set<string> | undefined) ?? [])];
    default:
      throw new Error(`memory db: ${op} not supported`);
  }
}

function conn() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export const dbReady = () => !!conn() || process.env.NODE_ENV !== "production";

async function run<T>(cmd: Cmd): Promise<T> {
  const c = conn();
  if (!c) {
    if (process.env.NODE_ENV === "production") throw new DbConfigError();
    return memRun(cmd) as T;
  }
  const res = await fetch(c.url, {
    method: "POST",
    headers: { authorization: `Bearer ${c.token}`, "content-type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { result?: T; error?: string };
  if (!res.ok || body.error) throw new Error(`Redis: ${body.error ?? res.status}`);
  return body.result as T;
}

export const db = {
  async get<T>(key: string): Promise<T | null> {
    const raw = await run<string | null>(["GET", key]);
    return raw ? (JSON.parse(raw) as T) : null;
  },
  set: (key: string, value: unknown) => run<string>(["SET", key, JSON.stringify(value)]),
  del: (key: string) => run<number>(["DEL", key]),
  sadd: (key: string, ...v: string[]) => run<number>(["SADD", key, ...v]),
  srem: (key: string, ...v: string[]) => run<number>(["SREM", key, ...v]),
  smembers: (key: string) => run<string[]>(["SMEMBERS", key]),
};
