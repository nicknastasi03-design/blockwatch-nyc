import { NextRequest, NextResponse } from "next/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: NextRequest) {
  let body: { email?: string; address?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  // TODO: persist to a real store (Resend audience, Supabase, etc.).
  // For now it is recorded in the Vercel function logs.
  console.log("[waitlist]", JSON.stringify({ email, address: (body.address || "").slice(0, 200) }));

  return NextResponse.json({ ok: true });
}
