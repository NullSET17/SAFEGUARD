import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import type { ApiResponse } from "@/types/api";

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
]);

const UploadMetadataSchema = z.object({
  caseId: z.string().trim().min(1).max(128),
  category: z.enum(["CHILD", "WOMAN", "SENIOR", "ADULT", "SOS_DIRECT"]),
  scenario: z.string().trim().min(1).max(10_000),
});

interface UploadResult {
  caseId: string;
  evidenceId: string;
}

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

function extractClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

function matchesMagicBytes(mime: string, bytes: Uint8Array): boolean {
  if (mime === "application/pdf") {
    // %PDF-
    return (
      bytes.length >= 5 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  }

  if (mime === "image/png") {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (mime === "image/jpeg") {
    // FF D8 FF
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }

  if (mime === "text/plain") {
    // Reject binary files containing null bytes; validate UTF-8
    for (let i = 0; i < Math.min(bytes.length, 4096); i++) {
      if (bytes[i] === 0x00) return false;
    }
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse<UploadResult>>> {
  const ip = extractClientIp(request);
  const rate = checkRateLimit(ip);

  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait a moment." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  // Pre-read header checks BEFORE reading any bytes into memory
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isFinite(contentLength) || contentLength > MAX_FILE_BYTES) {
      return NextResponse.json(
        { success: false, error: "File exceeds 4MB maximum size limit." },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return NextResponse.json(
      { success: false, error: "Unsupported content type." },
      { status: 415, headers: NO_STORE_HEADERS }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid multipart form payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsedMeta = UploadMetadataSchema.safeParse({
    caseId: formData.get("caseId"),
    category: formData.get("category"),
    scenario: formData.get("scenario"),
  });

  if (!parsedMeta.success) {
    return NextResponse.json(
      { success: false, error: "Invalid upload metadata." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { success: false, error: "Missing evidence file." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // Check MIME allowlist and size BEFORE buffering bytes into memory
  if (!ALLOWED_MIME_TYPES.has(fileEntry.type)) {
    return NextResponse.json(
      { success: false, error: "Unsupported file type." },
      { status: 415, headers: NO_STORE_HEADERS }
    );
  }

  if (fileEntry.size <= 0 || fileEntry.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { success: false, error: "File size must be between 1 byte and 4MB." },
      { status: 413, headers: NO_STORE_HEADERS }
    );
  }

  const arrayBuffer = await fileEntry.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  if (!matchesMagicBytes(fileEntry.type, bytes)) {
    return NextResponse.json(
      { success: false, error: "File signature does not match declared type." },
      { status: 415, headers: NO_STORE_HEADERS }
    );
  }

  const { caseId } = parsedMeta.data;
  const evidenceId = crypto.randomUUID();
  const safeExt =
    fileEntry.type === "application/pdf"
      ? "pdf"
      : fileEntry.type === "image/png"
        ? "png"
        : fileEntry.type === "image/jpeg"
          ? "jpg"
          : "txt";
  const storagePath = `${caseId}/${evidenceId}.${safeExt}`;

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceRoleKey) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);

    try {
      const uploadRes = await fetch(
        `${supabaseUrl}/storage/v1/object/evidence-vault/${encodeURIComponent(storagePath)}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            apikey: serviceRoleKey,
            "Content-Type": fileEntry.type,
            "x-upsert": "false",
          },
          body: bytes,
          signal: controller.signal,
        }
      );

      if (!uploadRes.ok) {
        return NextResponse.json(
          { success: false, error: "Unable to preserve evidence securely." },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, error: "Evidence preservation timed out." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return NextResponse.json(
    {
      success: true,
      data: { caseId, evidenceId },
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
