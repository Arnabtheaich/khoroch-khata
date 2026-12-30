import Tracker from "@/components/Tracker";
import Landing from "@/components/Landing";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

// Auth state is per-request; never statically cache this page.
export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  // Supabase not set up yet: show the clearly labelled dev preview instead
  // of crashing. See README for the exact setup steps.
  if (!isSupabaseConfigured()) {
    return <Tracker mode="preview" />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const params = await searchParams;
    return <Landing authError={params.auth_error === "1"} />;
  }

  const label =
    (user.user_metadata?.full_name as string | undefined) ??
    user.email ??
    "আমার অ্যাকাউন্ট";

  return <Tracker mode="supabase" userLabel={label} />;
}
