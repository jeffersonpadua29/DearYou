import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { z } from "zod";

export const dynamic = "force-dynamic";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const allowedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!url || !key || !allowedEmail) {
    return NextResponse.json({ error: "The private desk needs Supabase and ADMIN_EMAIL configured first." }, { status: 503 });
  }
  const parsed = credentialsSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
  if (parsed.data.email.toLowerCase() !== allowedEmail) {
    return NextResponse.json({ error: "This account is not permitted to use the private desk." }, { status: 403 });
  }

  const cookieStore = await cookies();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
    },
  });
  const { error } = await client.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.status === 404) {
      return NextResponse.json({
        error: "Supabase could not find this project endpoint. Check that the project URL and publishable key come from the same project.",
      }, { status: 503 });
    }
    if (error.code === "email_not_confirmed") {
      return NextResponse.json({
        error: "Confirm this user's email in Supabase Authentication before signing in.",
      }, { status: 401 });
    }
    return NextResponse.json({
      error: "Supabase rejected these credentials. Check the Auth user's email and password for this project.",
    }, { status: 401 });
  }
  const { data: { user } } = await client.auth.getUser();
  if (user?.email?.toLowerCase() !== allowedEmail) {
    await client.auth.signOut();
    return NextResponse.json({ error: "This account is not permitted to use the private desk." }, { status: 403 });
  }
  return NextResponse.json({ email: user.email });
}

export async function DELETE() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: "Supabase authentication is not configured." }, { status: 503 });
  const cookieStore = await cookies();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
    },
  });
  const { error } = await client.auth.signOut();
  if (error) return NextResponse.json({ error: "Could not sign out. Please try again." }, { status: 500 });
  return NextResponse.json({ success: true });
}
