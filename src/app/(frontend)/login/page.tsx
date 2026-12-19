"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [introVisible, setIntroVisible] = useState(true);
  const [introClosing, setIntroClosing] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIntroVisible(false);
      return;
    }
    const closeTimer = window.setTimeout(() => setIntroClosing(true), 1550);
    const hideTimer = window.setTimeout(() => setIntroVisible(false), 2100);
    return () => {
      window.clearTimeout(closeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      setError("Veuillez remplir tous les champs.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || data.status !== "success") {
        setError(data.message || "Email ou mot de passe incorrect.");
        return;
      }

      localStorage.setItem("onco_token", data.token);
      localStorage.setItem("onco_user", JSON.stringify(data.data.user));
      router.push("/");
    } catch {
      setError("Impossible de se connecter au serveur. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {introVisible && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#10243d] transition-opacity duration-500 ease-out ${
            introClosing ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <div className="intro-pop h-20 w-20 overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/25">
            <img
              src="/Flag_of_Algeria.svg"
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
          <p className="intro-rise mt-6 text-2xl font-extrabold tracking-tight text-white">
            ONCO-PRED <span className="text-[#76ddb8]">DZ</span>
          </p>
          <p className="intro-rise-delayed mt-2 text-sm text-[#c0d0df]">
            Plateforme nationale d&apos;oncologie · Algérie
          </p>
          <div className="mt-8 h-1 w-32 overflow-hidden rounded-full bg-white/15">
            <div className="intro-progress h-full w-full rounded-full bg-[#76ddb8]" />
          </div>
        </div>
      )}
      <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 h-12 w-12 overflow-hidden rounded-2xl shadow-sm ring-1 ring-slate-200">
            <img
              src="/Flag_of_Algeria.svg"
              alt=""
              aria-hidden="true"
              className="h-full w-full object-cover"
            />
          </div>
          <p className="text-sm font-semibold tracking-wide text-teal-700">
            ONCO-PRED DZ
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Connexion</h1>
          <p className="mt-2 text-sm text-slate-600">
            Connectez-vous pour accéder à la plateforme.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.dz"
                className="block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Mot de passe
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Connexion..." : "Se connecter"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Accès réservé au personnel autorisé.
        </p>
      </div>
    </main>
    </>
  );
}
