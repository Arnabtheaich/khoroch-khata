import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, supabaseUrl } from "@/lib/supabase/env";

/**
 * Permanently deletes the signed-in user's account and all their data.
 * Requires SUPABASE_SERVICE_ROLE_KEY (server-only env var, never exposed
 * to the client). Without it, returns 501 and the UI falls back to
 * "delete all my data" (rows only, account remains).
 */
export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured" },
      { status: 501 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json(
      {
        error:
          "Account deletion is not enabled on this deployment (missing server-only SUPABASE_SERVICE_ROLE_KEY). You can still delete all your data.",
      },
      { status: 501 },
    );
  }

  const admin = createAdminClient(supabaseUrl()!, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Delete data first (cascades would also handle it, but be explicit).
  await admin.from("expenses").delete().eq("user_id", user.id);
  await admin.from("user_categories").delete().eq("user_id", user.id);
  await admin.from("profiles").delete().eq("id", user.id);

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
