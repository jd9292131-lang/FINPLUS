"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    setIsSubmitting(true);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError("Não foi possível terminar a sessão.");
        return;
      }
      router.push("/entrar");
    } catch {
      setError("Não foi possível terminar a sessão.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <button
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        disabled={isSubmitting}
        onClick={signOut}
        type="button"
      >
        {isSubmitting ? "A terminar sessão…" : "Terminar sessão"}
      </button>
      {error && (
        <p aria-live="polite" className="mt-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </>
  );
}
