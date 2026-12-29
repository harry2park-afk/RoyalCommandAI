import { NextRequest, NextResponse } from "next/server";
import { RC_COOKIE, RC_HEADERS, rcEnabled, rcStart } from "@/lib/rc-core-sso";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  if (!rcEnabled(request.nextUrl.origin, process.env.VERCEL_ENV, process.env.NEXT_PUBLIC_SUPABASE_URL)) {
    return new NextResponse("Joint AI Room connection unavailable.", { status: 503, headers: RC_HEADERS });
  }
  const source = request.nextUrl.searchParams.get("source") || "canonical";
  if (request.nextUrl.searchParams.getAll("source").length > 1 || (source !== "canonical" && source !== "platform" && source !== "legacy")) {
    return new NextResponse("Invalid RC office source.", {status:400,headers:RC_HEADERS});
  }
  const start = rcStart(lang, source);
  const response = NextResponse.redirect(start.url, { status: 303, headers: RC_HEADERS });
  response.cookies.set(RC_COOKIE, start.cookie, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 300 });
  return response;
}
