import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const RC_CORE = "https://royalcommand.ai";
export const RC_PREVIEW = "https://royal-command-ai-git-feat-indep-0be966-harry2park-afks-projects.vercel.app";
export const RC_SUPABASE = "https://aygawkavujjmybekswrg.supabase.co";
export const RC_OWNER_ID = "610e03ab-15dd-474e-821e-30f78956300d";
export const RC_OWNER_EMAIL = "harry@royalcommand.ai";
export const RC_COOKIE = "__Host-rc-joint-sso";
export const RC_HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'" };
const hex = /^[a-f0-9]{64}$/;
export function rcLanguage(value: string | null | undefined) {
  return ["en", "ko", "ja", "zh", "hi"].includes(value || "") ? value! : "en";
}
export function rcHash(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
export function rcStart(lang: string | null) {
  const state = randomBytes(32).toString("hex");
  const verifier = randomBytes(32).toString("hex");
  const language = rcLanguage(lang);
  const authorize = new URL("/v4/joint-ai-authorize", RC_CORE);
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("challenge", rcHash(verifier));
  authorize.searchParams.set("lang", language);
  return { url: authorize, cookie: [state, verifier, language].join(".") };
}
export function rcCallback(url: URL, cookie: string | undefined) {
  const [state, verifier, language, ...extras] = (cookie || "").split(".");
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  if (!state || !verifier || !language || extras.length || !hex.test(state) || !hex.test(verifier) ||
      !code || !hex.test(code) || !returnedState || !hex.test(returnedState) ||
      url.searchParams.getAll("state").length !== 1 || url.searchParams.getAll("code").length !== 1 ||
      !timingSafeEqual(Buffer.from(state, "hex"), Buffer.from(returnedState, "hex"))) return null;
  return { code, state, verifier, language: rcLanguage(language) };
}
export function rcEnabled(origin: string, deployment: string | undefined, supabase: string | undefined) {
  return origin === RC_PREVIEW && deployment === "preview" && supabase?.replace(/\/$/, "") === RC_SUPABASE;
}
export function rcOffice(language: string | undefined) {
  return new URL("/v4/enter?lang=" + rcLanguage(language), RC_CORE);
}
export function rcExistingOwner(user: {id?: string; email?: string; email_confirmed_at?: string | null; banned_until?: string | null} | null | undefined) {
  return user?.id === RC_OWNER_ID && user.email?.toLowerCase() === RC_OWNER_EMAIL &&
    Boolean(user.email_confirmed_at) && (!user.banned_until || Date.parse(user.banned_until) <= Date.now());
}
