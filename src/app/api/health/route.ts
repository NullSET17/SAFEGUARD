import { NextResponse } from "next/server";

export async function GET() {
  const aiKeyPresent = Boolean(process.env.GEMINI_API_KEY);
  const supabasePresent = Boolean(
    process.env.SUPABASE_URL &&
      process.env.SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  return NextResponse.json(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
      readiness: {
        aiKeyPresent,
        supabasePresent,
      },
    },
    { status: 200 }
  );
}
