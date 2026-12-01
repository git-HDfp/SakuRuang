import { createSupabaseBrowserClient } from "./client";

export const RECEIPT_BUCKET = "transaction-receipts";
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

/**
 * Mengompres foto nota di sisi browser agar hemat kuota & cepat diunggah
 * (maksimum lebar/tinggi 1400px, kualitas 0.82 WebP/JPEG).
 */
export async function compressReceiptImage(
  file: File
): Promise<{ blob: Blob; contentType: string; extension: string }> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error("Format gambar harus JPG, PNG, atau WebP.");
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Ukuran file terlalu besar (maksimum 15 MB sebelum kompresi).");
  }

  // Jika sudah ringan (< 450KB), unggah langsung tanpa re-encode
  if (file.size <= 450 * 1024) {
    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : "jpg";
    return {
      blob: file,
      contentType: file.type === "image/jpg" ? "image/jpeg" : file.type,
      extension: ext,
    };
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Gagal membaca file gambar nota."));
      image.src = bitmapUrl;
    });

    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { blob: file, contentType: file.type, extension: "jpg" };
    }

    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82)
    );

    if (!blob) {
      return { blob: file, contentType: file.type, extension: "jpg" };
    }

    if (blob.size > MAX_RECEIPT_BYTES) {
      throw new Error("Ukuran gambar setelah kompresi masih melebihi 5 MB.");
    }

    return {
      blob,
      contentType: "image/jpeg",
      extension: "jpg",
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadReceiptToSupabase(params: {
  spaceId: string;
  occurredAt: string;
  file: File;
}): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  try {
    const compressed = await compressReceiptImage(params.file);
    const monthFolder =
      /^\d{4}-\d{2}/.test(params.occurredAt)
        ? params.occurredAt.slice(0, 7)
        : new Date().toISOString().slice(0, 7);

    const uniqueId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const path = `${params.spaceId}/${monthFolder}/${uniqueId}.${compressed.extension}`;
    const supabase = createSupabaseBrowserClient();

    const { error } = await supabase.storage
      .from(RECEIPT_BUCKET)
      .upload(path, compressed.blob, {
        contentType: compressed.contentType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (error) {
      if (error.message.toLowerCase().includes("bucket")) {
        return {
          ok: false,
          error:
            "Bucket Storage 'transaction-receipts' belum dibuat. Jalankan SQL migrasi 0002_transaction_receipts.sql di Supabase SQL Editor terlebih dahulu.",
        };
      }
      return { ok: false, error: `Gagal mengunggah foto nota: ${error.message}` };
    }

    return { ok: true, path };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal memproses foto bukti nota.",
    };
  }
}

export async function createReceiptSignedUrl(
  path: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.storage
    .from(RECEIPT_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function createReceiptSignedUrlsMap(
  paths: string[],
  expiresInSeconds = 3600
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  const map = new Map<string, string>();
  if (uniquePaths.length === 0) return map;

  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.storage
    .from(RECEIPT_BUCKET)
    .createSignedUrls(uniquePaths, expiresInSeconds);

  if (error || !data) return map;

  for (const item of data) {
    if (item.path && item.signedUrl) {
      map.set(item.path, item.signedUrl);
    }
  }
  return map;
}

export async function fetchReceiptAsBytesAndDataUrl(
  signedUrl: string
): Promise<{ bytes: Uint8Array; dataUrl: string; mimeType: string } | null> {
  try {
    const res = await fetch(signedUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    const mimeType = blob.type || "image/jpeg";
    const arrayBuffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Gagal konversi gambar"));
      reader.readAsDataURL(blob);
    });

    return { bytes, dataUrl, mimeType };
  } catch {
    return null;
  }
}
