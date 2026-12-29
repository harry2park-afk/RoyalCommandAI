import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/admin";
import { RC_CORE, RC_PREVIEW, RC_COOKIE, RC_HEADERS, RC_OWNER_EMAIL, RC_OWNER_ID, rcCallback, rcEnabled, rcExistingOwner, rcOffice } from "@/lib/rc-core-sso";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const clear = (r: NextResponse) => {
    r.cookies.set(RC_COOKIE, "", { httpOnly: true, secure: true, path: "/", sameSite: "lax", maxAge: 0 });
    return r;
  };
  const grant = rcCallback(request.nextUrl, request.cookies.get(RC_COOKIE)?.value);
  const fail = (status: number) => clear(new NextResponse(
    '<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Joint AI Room</title><p>Joint AI Room connection could not be verified.</p><a href="' + rcOffice(grant?.language, grant?.officeSource).href + '">Back to office</a>',
    { status, headers: { ...RC_HEADERS, "Content-Type": "text/html; charset=utf-8" } }
  ));
  if (!rcEnabled(request.nextUrl.origin, process.env.VERCEL_ENV, process.env.NEXT_PUBLIC_SUPABASE_URL)) return fail(503);
  if (!grant) return fail(403);
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!anon) return fail(503);
    // Do not write any session cookies until the pinned owner is verified.
    const incoming = new Map(request.cookies.getAll().map(c => [c.name, c.value]));
    const outgoing = new Map<string, {name: string; value: string; options: CookieOptions}>();
    const supabase = createServerClient(url, anon, { cookies: {
      getAll: () => [...incoming].map(([name, value]) => ({ name, value })),
      setAll: cookies => { for (const c of cookies) { incoming.set(c.name, c.value); outgoing.set(c.name, c); } },
    }});
    const { data: current } = await supabase.auth.getUser();
    if (current.user && !rcExistingOwner(current.user)) return fail(403);
    const admin = createAdminClient();
    const {data: account, error: accountError} = await admin.auth.admin.getUserById(RC_OWNER_ID);
    if (accountError || !rcExistingOwner(account.user)) return fail(403);
    const {data: factors, error: factorsError} = await admin.auth.admin.mfa.listFactors({userId: RC_OWNER_ID});
    // Do not circumvent a registered second factor.
    if (factorsError || !factors || factors.factors.some(f => f.status === "verified")) return fail(403);
    const proof = await fetch(new URL("/api/rc-joint-redeem", RC_CORE), {
      method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({code:grant.code,state:grant.state,verifier:grant.verifier}),
      cache:"no-store", redirect:"error", signal: AbortSignal.timeout(8000)
    });
    if (!proof.ok || (await proof.json()).ok !== true) return fail(403);
    if (!current.user) {
      // The account already exists, has a confirmed email, and is the expressly approved owner.
      // No email is sent, no password is read, and no signup path is used.
      const {data: link, error: linkError} = await admin.auth.admin.generateLink({type:"magiclink",email:RC_OWNER_EMAIL});
      if (linkError || !rcExistingOwner(link.user) || !link.properties?.hashed_token) return fail(403);
      const {data: verified, error: verifyError} = await supabase.auth.verifyOtp({type:"email",token_hash:link.properties.hashed_token});
      if (verifyError || !verified.session || !rcExistingOwner(verified.user)) return fail(403);
    }
    const room = new URL("/rooms/rca", RC_PREVIEW);
    room.searchParams.set("lang", grant.language);
    room.searchParams.set("rcOffice", grant.officeSource);
    room.searchParams.set("rcLinked", "1");
    const response = clear(NextResponse.redirect(room, {status:303, headers:RC_HEADERS}));
    for (const c of outgoing.values()) response.cookies.set(c.name,c.value,{...c.options,secure:true,sameSite:"lax",path:"/"});
    return response;
  } catch { return fail(503); }
}
