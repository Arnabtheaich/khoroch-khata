"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signInWithGoogle() {
    setBusy(true);
    setError("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      setError("লগইন শুরু করা যায়নি। আবার চেষ্টা করুন।");
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-block"
        onClick={signInWithGoogle}
        disabled={busy}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#fff"
            d="M21.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.6Z"
          />
          <path
            fill="#fff"
            opacity=".85"
            d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
          />
          <path
            fill="#fff"
            opacity=".7"
            d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"
          />
          <path
            fill="#fff"
            opacity=".55"
            d="M12 4.7c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 4.7 12 4.7Z"
          />
        </svg>
        {busy ? "অপেক্ষা করুন…" : "Google দিয়ে লগইন করুন"}
      </button>
      {error && (
        <p className="feedback-err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
