import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_LIVE_BASE_URL = "https://georgiavotesvisual.com/";

const serverDataCache = new Map<string, Promise<unknown>>();

function normalizeRelativeStaticPath(url: string): string | null {
  if (/^https?:\/\//i.test(url)) return null;
  return url.replace(/^\/+/, "");
}

async function loadStaticDataUncached(url: string, description: string): Promise<unknown> {
  const relativePath = normalizeRelativeStaticPath(url);

  // 1. Try local public/ directory first (supports local dev/build with public/static symlink)
  if (relativePath) {
    const localPath = path.resolve(process.cwd(), "public", relativePath);
    try {
      const contents = await fs.readFile(localPath, "utf8");
      return JSON.parse(contents) as unknown;
    } catch {
      // Fall through to live origin when local symlink/file is unavailable (e.g., CI)
    }
  }

  // 2. Fallback to live site (or custom PRERENDER_DATA_BASE_URL)
  const baseUrl = (process.env.PRERENDER_DATA_BASE_URL || DEFAULT_LIVE_BASE_URL).replace(/\/+$/, "/");
  const resolvedUrl = relativePath ? new URL(relativePath, baseUrl).toString() : url;

  const response = await fetch(resolvedUrl);
  if (!response.ok) {
    if (response.status === 404) {
      console.warn(`Data file not available for ${description} (${resolvedUrl}). Skipping.`);
      return null;
    }
    console.error(`ERROR loading ${description} from ${resolvedUrl}: ${response.statusText}`);
    throw new Error(`Failed to load ${description}: ${response.statusText}`);
  }

  return response.json();
}

export function readStaticDataFileOnServer(url: string, description: string): Promise<unknown> {
  const cached = serverDataCache.get(url);
  if (cached) return cached;

  const pending = loadStaticDataUncached(url, description).catch((err) => {
    serverDataCache.delete(url);
    throw err;
  });
  serverDataCache.set(url, pending);
  return pending;
}
