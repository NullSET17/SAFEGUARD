import dns from "node:dns/promises";
import net from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import type { ApiResponse } from "@/types/api";

const MAX_RESPONSE_BYTES = 1024 * 1024; // 1MB
const FETCH_TIMEOUT_MS = 6000;

const FetchUrlSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

interface FetchUrlResult {
  status: number;
  contentType: string;
  title?: string;
  snippet: string;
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

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b] = parts;

  // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 0 || a === 10 || a === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16
  if (a === 192 && b === 168) return true;
  // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved)
  if (a >= 224) return true;

  return false;
}

function isBlockedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("::ffff:")) {
    const mappedV4 = normalized.slice(7);
    if (net.isIPv4(mappedV4)) return isBlockedIpv4(mappedV4);
  }
  // fc00::/7 (unique local), fe80::/10 (link-local), ff00::/8 (multicast)
  if (
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb") ||
    normalized.startsWith("ff")
  ) {
    return true;
  }
  return false;
}

function isBlockedIpAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  return net.isIP(lower) !== 0;
}

async function readCappedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      const remaining = maxBytes - totalBytes;
      if (remaining <= 0) break;

      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        totalBytes += remaining;
        break;
      }

      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse<FetchUrlResult>>> {
  const ip = extractClientIp(request);
  const rate = checkRateLimit(ip);

  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait a moment." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON request body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsedInput = FetchUrlSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      { success: false, error: "Invalid URL parameter." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(parsedInput.data.url);
  } catch {
    return NextResponse.json(
      { success: false, error: "Malformed URL." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (parsedUrl.protocol !== "https:") {
    return NextResponse.json(
      { success: false, error: "Only https:// URLs are permitted." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  if (isBlockedHostname(parsedUrl.hostname)) {
    return NextResponse.json(
      { success: false, error: "Target host is not permitted." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const resolved = await dns.lookup(parsedUrl.hostname, { all: true });
    if (resolved.length === 0 || resolved.some((entry) => isBlockedIpAddress(entry.address))) {
      return NextResponse.json(
        { success: false, error: "Target host resolved to a restricted address." },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to resolve target host." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const upstream = await fetch(parsedUrl.toString(), {
      method: "GET",
      redirect: "error",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/json,text/plain;q=0.9",
      },
    });

    const contentType = upstream.headers.get("content-type") ?? "text/plain";
    const text = await readCappedText(upstream, MAX_RESPONSE_BYTES);
    const titleMatch = text.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
    const title = titleMatch?.[1]?.trim();
    const snippet = text.replace(/\s+/g, " ").trim().slice(0, 500);

    return NextResponse.json(
      {
        success: true,
        data: {
          status: upstream.status,
          contentType,
          ...(title ? { title } : {}),
          snippet,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        success: false,
        error: isAbort
          ? "External request timed out."
          : "Unable to fetch external resource.",
      },
      { status: isAbort ? 504 : 400, headers: NO_STORE_HEADERS }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
