"use client";

import LoginPortal from "./LoginPortal";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Fingerprint } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// The old Royal Gate visual/voice interface is archived as inert development
// material. This is the ordinary account sign-in fallback for unrelated paths.
// Joint AI Room is routed to the existing RC session bridge by middleware.
function LoginForm({compact=false}: {compact?: boolean}) {
 const router=useRouter(),params=useSearchParams();
 const [email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const configured=Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
 function enter(){
  const next=params.get("next");
  const target=next&&next.startsWith("/")&&!next.startsWith("//")&&!next.includes("\\")?next:compact?"/rcv3":"/dashboard";
  router.push(target);router.refresh();
 }
 async function signIn(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");
  try{
   const response=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Login failed");enter();
  }catch(err){setError(err instanceof Error?err.message:"Login failed")}finally{setBusy(false)}
 }
 async function passkey(){
  if(!configured)return;setBusy(true);setError("");
  try{
   const supabase=createClient();
   const {data,error:failure}=await supabase.auth.signInWithPasskey();
   if(failure)throw failure;if(!data?.session||!data?.user)throw new Error("Passkey verification did not create a session.");
   enter();
  }catch(err){setError(err instanceof Error?err.message:"Passkey verification failed")}finally{setBusy(false)}
 }
 return <main className="mx-auto w-full max-w-lg px-4 py-6">
  {!compact&&<Link href="https://royalcommand.ai/v4/enter" className="rc-btn rc-btn-ghost mb-4">Back to office</Link>}
  <section className="rc-card p-6"><h1 className="text-2xl font-semibold">Sign in</h1>
   <button type="button" disabled={!configured||busy} onClick={()=>void passkey()} className="rc-btn rc-btn-primary mt-4 w-full py-3"><Fingerprint size={18}/> Enter with Face / Fingerprint / Passkey</button>
   <form onSubmit={signIn} className="mt-6 space-y-4">
    <input className="rc-input" aria-label="Email" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email" required/>
    <input className="rc-input" aria-label="Password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password" required/>
    {error&&<p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
    <button className="rc-btn rc-btn-ghost w-full" disabled={busy}>{busy?"Signing in…":"Secure account sign in"}</button>
   </form>
   <p className="mt-6 text-sm text-[var(--muted)]">New here? <Link href="/signup" className="text-[var(--gold-soft)]">Create account</Link></p>
  </section>
 </main>;
}
export default function LoginPage(){
 return <Suspense fallback={<main className="p-8">Loading…</main>}><LoginPortal mobile={<LoginForm/>} form={<LoginForm compact/>}/></Suspense>;
}
