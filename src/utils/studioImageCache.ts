// Local-only IndexedDB image store for FGOM21 Image Studio (Zero-Database Privacy)
const DB_NAME = "fgom21_studio_local_v1";
const STORE_NAME = "images";

function openStudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveStudioImageLocally(imageId: string, blobOrDataUrl: Blob | string): Promise<boolean> {
  const db = await openStudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(blobOrDataUrl, imageId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadStudioImageLocally(imageId: string): Promise<string | null> {
  const db = await openStudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(imageId);
      req.onsuccess = () => {
        const val = req.result;
        if (!val) return resolve(null);
        if (typeof val === "string") return resolve(val);
        if (val instanceof Blob) return resolve(URL.createObjectURL(val));
        resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// Cleanly trims any bottom provider watermark strip and enforces exact requested aspect dimensions (w x h)
async function trimBottomWatermarkIfNeeded(blob: Blob, url: string): Promise<Blob> {
  if (!url.includes("trim=1")) return blob;
  try {
    const qs = new URL(url, window.location.origin).searchParams;
    const tw = Number(qs.get("tw")) || 0;
    const th = Number(qs.get("th")) || 0;
    const bmp = await createImageBitmap(blob);
    // Always crop at least the bottom 9% (where Pollinations stamps its badge)
    const usableH = Math.max(64, Math.floor(bmp.height * 0.9));
    let srcX = 0;
    let srcY = 0;
    let srcW = bmp.width;
    let srcH = usableH;

    // Match exact target aspect ratio (tw / th) cleanly from the watermark-free area
    if (tw > 0 && th > 0) {
      const targetRatio = tw / th;
      const currentRatio = srcW / srcH;
      if (currentRatio > targetRatio) {
        srcW = Math.round(srcH * targetRatio);
        srcX = Math.floor((bmp.width - srcW) / 2);
      } else {
        srcH = Math.round(srcW / targetRatio);
        srcY = Math.max(0, Math.floor((usableH - srcH) / 2));
      }
    }

    const outW = tw > 0 ? tw : srcW;
    const outH = th > 0 ? th : srcH;
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bmp.close();
      return blob;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
    bmp.close();

    const croppedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.94)
    );
    return croppedBlob || blob;
  } catch {
    return blob;
  }
}

export async function persistVisionUrlToLocalDb(url: string): Promise<string> {
  if (!url || url.startsWith("idb://")) return url;
  try {
    const r = await fetch(url);
    if (!r.ok) return url;
    const rawBlob = await r.blob();
    const cleanBlob = await trimBottomWatermarkIfNeeded(rawBlob, url);
    const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const saved = await saveStudioImageLocally(id, cleanBlob);
    return saved ? `idb://${id}` : URL.createObjectURL(cleanBlob);
  } catch {
    return url;
  }
}
