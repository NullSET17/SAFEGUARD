import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import type { ApiResponse } from "@/types/api";

const NormalizedCategory = z
  .string()
  .trim()
  .optional()
  .transform((val) => {
    const upper = (val ?? "").toUpperCase();
    if (upper === "CHILD") return "CHILD" as const;
    if (upper === "WOMAN") return "WOMAN" as const;
    if (upper === "SENIOR" || upper === "SENIOR CITIZEN") return "SENIOR" as const;
    if (upper === "ADULT") return "ADULT" as const;
    return "SOS_DIRECT" as const;
  });

const DispatchInputSchema = z.object({
  category: NormalizedCategory,
  scenario: z
    .string()
    .trim()
    .max(10_000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : "Immediate SOS Emergency")),
  urgencyLevel: z
    .enum(["CRITICAL_SOS", "URGENT_DISPATCH", "COUNSELOR_OUTREACH"])
    .optional()
    .default("CRITICAL_SOS"),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  coverStory: z.string().trim().max(10_000).nullable().optional(),
  timestamp: z.string().trim().max(100).nullable().optional(),
});

interface DispatchResult {
  caseId: string;
  caseCode: string;
  assignedHelpline: string;
  emailDispatched: boolean;
  smsDispatched: boolean;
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

function assignHelpline(
  category: z.infer<typeof DispatchInputSchema>["category"],
  scenario: string,
  urgencyLevel: z.infer<typeof DispatchInputSchema>["urgencyLevel"]
): string {
  if (category === "SOS_DIRECT" || urgencyLevel === "CRITICAL_SOS") return "112";
  const lower = scenario.toLowerCase();
  if (lower.includes("sad") || lower.includes("stress")) return "14416";
  switch (category) {
    case "CHILD":
      return "1098";
    case "WOMAN":
      return "181";
    case "SENIOR":
      return "14567";
    case "ADULT":
      return urgencyLevel === "COUNSELOR_OUTREACH" ? "14416" : "112";
  }
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const fallback = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "SAFEGUARD-Crisis-Dispatch/1.0",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { display_name?: string };
    return data?.display_name?.trim() || fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse<DispatchResult>>> {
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

  const parsed = DispatchInputSchema.safeParse(body);
  if (!parsed.success) {
    if (process.env.NODE_ENV === "development") {
      console.error("Dispatch validation failed:", parsed.error.flatten());
    }
    return NextResponse.json(
      { success: false, error: "Invalid dispatch parameters." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { category, scenario, urgencyLevel, coverStory } = parsed.data;
  const latitude = parsed.data.latitude ?? parsed.data.lat ?? null;
  const longitude = parsed.data.longitude ?? parsed.data.lng ?? null;

  const caseCode = `SG-${Math.floor(100000 + Math.random() * 900000)}`;
  const assignedHelpline = assignHelpline(category, scenario, urgencyLevel);
  const resolvedAddress =
    latitude !== null && longitude !== null
      ? await reverseGeocode(latitude, longitude)
      : "Location unavailable (GPS not granted)";
  const mapsUrl =
    latitude !== null && longitude !== null
      ? `https://www.google.com/maps?q=${latitude},${longitude}`
      : "Location unavailable";

  let caseId: string = crypto.randomUUID();

  const supabaseUrl =
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceRoleKey) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const insertRes = await fetch(`${supabaseUrl}/rest/v1/incidents`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          apikey: serviceRoleKey,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        signal: controller.signal,
        body: JSON.stringify({
          id: caseId,
          case_code: caseCode,
          category,
          scenario,
          urgency_level: urgencyLevel,
          assigned_helpline: assignedHelpline,
          latitude,
          longitude,
          resolved_address: resolvedAddress,
          cover_story: coverStory ?? null,
          email_dispatched: false,
          sms_dispatched: false,
          status: "OPEN",
        }),
      });

      if (insertRes.ok) {
        const rows = (await insertRes.json()) as Array<{ id?: string }>;
        if (rows?.[0]?.id) caseId = rows[0].id;
      } else {
        console.error("Supabase incident insert failed:", insertRes.status);
      }
    } catch (err) {
      console.error("Supabase incident insert error:", err);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Real Email via Nodemailer
  let emailDispatched = false;
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const alertEmail = process.env.RESPONDER_ALERT_EMAIL;

  if (smtpHost && smtpUser && smtpPass && alertEmail) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      await transporter.sendMail({
        from: `"SAFEGUARD Dispatch" <${smtpUser}>`,
        to: alertEmail,
        subject: `[${urgencyLevel}] SAFEGUARD ${caseCode} — Helpline ${assignedHelpline}`,
        text: [
          `Case Code: ${caseCode}`,
          `Category: ${category}`,
          `Scenario: ${scenario}`,
          `Urgency: ${urgencyLevel}`,
          `Assigned Helpline: ${assignedHelpline}`,
          `Resolved Address: ${resolvedAddress}`,
          coverStory ? `Cover Story: ${coverStory}` : null,
          `Google Maps: ${mapsUrl}`,
        ]
          .filter(Boolean)
          .join("\n"),
      });

      emailDispatched = true;
    } catch (err) {
      console.error("Nodemailer dispatch failed:", err);
    }
  }

  // Real Mobile Alert via Telegram Bot API
  let smsDispatched = false;
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChatId = process.env.TELEGRAM_CHAT_ID;

  if (telegramToken && telegramChatId) {
    const tgController = new AbortController();
    const tgTimeout = setTimeout(() => tgController.abort(), 6000);
    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${telegramToken}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          signal: tgController.signal,
          body: JSON.stringify({
            chat_id: telegramChatId,
            text: `🚨 SAFEGUARD SOS [${caseCode}]\nCategory: ${category}\nScenario: ${scenario}\nUrgency: ${urgencyLevel}\nHelpline: ${assignedHelpline}\nLocation: ${resolvedAddress || "GPS Attached"}\nMap: ${mapsUrl}`,
            disable_web_page_preview: false,
          }),
        }
      );
      if (tgRes.ok) {
        smsDispatched = true;
      } else {
        const errBody = await tgRes.text().catch(() => "");
        console.error("Telegram dispatch failed:", tgRes.status, errBody);
      }
    } catch (err) {
      console.error("Telegram dispatch error:", err);
    } finally {
      clearTimeout(tgTimeout);
    }
  }

  // Update dispatch flags on Supabase row
  if (supabaseUrl && serviceRoleKey && (emailDispatched || smsDispatched)) {
    const updateController = new AbortController();
    const updateTimeout = setTimeout(() => updateController.abort(), 4000);
    try {
      await fetch(
        `${supabaseUrl}/rest/v1/incidents?id=eq.${encodeURIComponent(caseId)}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            apikey: serviceRoleKey,
            "Content-Type": "application/json",
          },
          signal: updateController.signal,
          body: JSON.stringify({
            email_dispatched: emailDispatched,
            sms_dispatched: smsDispatched,
            status: "DISPATCHED",
          }),
        }
      );
    } catch (err) {
      console.error("Supabase dispatch flag update error:", err);
    } finally {
      clearTimeout(updateTimeout);
    }
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        caseId,
        caseCode,
        assignedHelpline,
        emailDispatched,
        smsDispatched,
      },
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
