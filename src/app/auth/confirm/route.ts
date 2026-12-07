import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const token_hash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  // No user-supplied next URL: confirmation and recovery have fixed destinations.
  if (token_hash && token_hash.length <= 512 && (type === "email" || type === "signup" || type === "recovery")) {
    try {
      const db = await createClient();
      const { error } = await db.auth.verifyOtp({ token_hash, type });
      if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/reset-password" : "/plans", request.url));
    } catch { /* Invalid configuration or upstream failure: show a generic retry path. */ }
  }
  return NextResponse.redirect(new URL("/auth/link-error", request.url));
}
