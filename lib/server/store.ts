import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

// two drivers behind one tiny interface:
//  - vercel blob, PRIVATE access. blobs have no public address, so photos can only be read
//    through our own api route, and only while the card is alive.
//  - a plain folder, for running on your own machine.
export interface Store {
  put(key: string, body: Buffer | string, type: string, ttlDays: number, overwrite?: boolean): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  del(keys: string[]): Promise<void>;
  /** when each file under a prefix was written, in ms */
  times(prefix: string): Promise<number[]>;
}

const blobStore: Store = {
  async put(key, body, type, ttlDays, overwrite = false) {
    const { put } = await import("@vercel/blob");
    await put(key, body, {
      access: "private", contentType: type, addRandomSuffix: false,
      allowOverwrite: overwrite, cacheControlMaxAge: 60, ttlDays,
    });
  },
  async get(key) {
    const { get } = await import("@vercel/blob");
    const r = await get(key, { access: "private", useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return Buffer.from(await new Response(r.stream).arrayBuffer());
  },
  async del(keys) {
    const { del } = await import("@vercel/blob");
    await del(keys);
  },
  async times(prefix) {
    const { list } = await import("@vercel/blob");
    const r = await list({ prefix, limit: 200 });
    return r.blobs.map((b) => new Date(b.uploadedAt).getTime());
  },
};

const root = path.join(/* turbopackIgnore: true */ process.cwd(), process.env.CARD_DATA_DIR || ".data");
const at = (key: string) => {
  const p = path.join(root, key);
  if (!p.startsWith(root + path.sep)) throw new Error("bad key");
  return p;
};
const fileStore: Store = {
  async put(key, body, _type, _ttl, overwrite = false) {
    await fs.mkdir(path.dirname(at(key)), { recursive: true });
    await fs.writeFile(at(key), body, { flag: overwrite ? "w" : "wx" });
  },
  async get(key) {
    try { return await fs.readFile(at(key)); } catch { return null; }
  },
  async del(keys) {
    for (const k of keys) await fs.rm(at(k), { force: true });
  },
  async times(prefix) {
    try {
      const names = await fs.readdir(at(prefix));
      return Promise.all(names.map(async (n) => (await fs.stat(path.join(at(prefix), n))).mtimeMs));
    } catch { return []; }
  },
};

export class NotConfigured extends Error {}

export function store(): Store {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return blobStore;
  // a serverless disk forgets everything, so refuse loudly instead of losing people's cards
  if (process.env.VERCEL) throw new NotConfigured("connect a private vercel blob store to this project");
  return fileStore;
}
