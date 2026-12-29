import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest, requestHeaders = request.headers) {
  let supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key || url.includes("your-project")) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isProtected =
    path.startsWith("/dashboard") ||
    path.startsWith("/rooms") ||
    path.startsWith("/settings");

  const ownerJointPreview = request.nextUrl.hostname === "royal-command-ai-git-feat-indep-0be966-harry2park-afks-projects.vercel.app" && process.env.VERCEL_ENV === "preview";
  const legacyJointLogin = path === "/login" && request.nextUrl.searchParams.get("next") === "/rooms/rca";
  if (ownerJointPreview && (path === "/rooms/rca" || legacyJointLogin)) {
    const langValue = request.nextUrl.searchParams.get("lang");
    const lang = ["en","ko","ja","zh","hi"].includes(langValue || "") ? langValue! : "en";
    const platform = request.nextUrl.searchParams.get("rcOffice") === "platform";
    const back = new URL("/v4/enter?lang=" + lang, platform ? "https://rc-v4-model-room.harry2park.chatgpt.site" : "https://royalcommand.ai");
    if (user && legacyJointLogin) {
      // An existing authenticated room session never needs the old Gate.
      return NextResponse.redirect(new URL("/rooms/rca", request.nextUrl.origin), 303);
    }
    if (!user) {
      if (request.nextUrl.searchParams.get("rcLinked") === "1") {
        return new NextResponse('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><p>Joint AI Room session could not be restored.</p><a href="'+back.href+'">Back to office</a>', {status:403,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"}});
      }
      const start = new URL("/api/auth/rc-core/start", request.nextUrl.origin);
      start.searchParams.set("source", "legacy");
      start.searchParams.set("lang", lang);
      return NextResponse.redirect(start, 303);
    }
  }
  if (isProtected && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", path);
    return NextResponse.redirect(redirectUrl);
  }

  if ((path === "/login" || path === "/signup") && user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}
