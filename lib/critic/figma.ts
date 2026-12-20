// Figma intake (§5.2.2): parse file key + node ids from a URL, render via
// the Images API, download PNGs. Caps at 8 images per review.

const MAX_FRAMES = 8;

export interface FigmaRender {
  nodeId: string;
  data: Buffer;
}

export function parseFigmaUrl(url: string): { fileKey: string; nodeId?: string } | null {
  const m = url.match(/figma\.com\/(?:file|design|proto)\/([A-Za-z0-9]+)/);
  if (!m) return null;
  const fileKey = m[1];
  const nodeMatch = url.match(/node-id=([^&]+)/);
  const nodeId = nodeMatch ? decodeURIComponent(nodeMatch[1]).replace(/-/g, ":") : undefined;
  return { fileKey, nodeId };
}

interface FigmaNode {
  id: string;
  type: string;
  children?: FigmaNode[];
}

interface FigmaFileResponse {
  document?: { children?: FigmaNode[] };
}

interface FigmaImagesResponse {
  err?: string;
  images?: Record<string, string | null>;
}

async function figmaGet<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`https://api.figma.com${path}`, {
    headers: { "X-Figma-Token": token },
  });
  if (!res.ok) {
    throw new Error(`Figma API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  return res.json();
}

/** Render the linked node (or the file's top-level frames) as PNGs. */
export async function fetchFigmaRenders(url: string): Promise<FigmaRender[]> {
  const token = process.env.FIGMA_TOKEN;
  if (!token) throw new Error("FIGMA_TOKEN is not set — add it to .env.local to review Figma links.");

  const parsed = parseFigmaUrl(url);
  if (!parsed) throw new Error("Could not parse a Figma file key from that URL.");

  let nodeIds: string[];
  if (parsed.nodeId) {
    nodeIds = [parsed.nodeId];
  } else {
    // No node id: render the file's top-level frames (capped)
    const file = await figmaGet<FigmaFileResponse>(`/v1/files/${parsed.fileKey}?depth=2`, token);
    const frames: string[] = [];
    for (const page of file.document?.children ?? []) {
      for (const child of page.children ?? []) {
        if (child.type === "FRAME" || child.type === "COMPONENT" || child.type === "SECTION") {
          frames.push(child.id);
        }
      }
    }
    if (frames.length === 0) throw new Error("No top-level frames found in the Figma file.");
    if (frames.length > MAX_FRAMES) {
      throw new Error(
        `The file has ${frames.length} top-level frames (cap is ${MAX_FRAMES}). Link a specific frame with node-id instead.`
      );
    }
    nodeIds = frames;
  }

  const images = await figmaGet<FigmaImagesResponse>(
    `/v1/images/${parsed.fileKey}?ids=${encodeURIComponent(nodeIds.join(","))}&format=png&scale=2`,
    token
  );
  if (images.err) throw new Error(`Figma render error: ${images.err}`);

  const renders: FigmaRender[] = [];
  for (const [nodeId, imgUrl] of Object.entries(images.images ?? {})) {
    if (!imgUrl) continue;
    const res = await fetch(imgUrl);
    if (!res.ok) continue;
    renders.push({ nodeId, data: Buffer.from(await res.arrayBuffer()) });
    if (renders.length >= MAX_FRAMES) break;
  }
  if (renders.length === 0) throw new Error("Figma returned no renders for that link.");
  return renders;
}
