"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import { ArrowRight, WarningCircle } from "@phosphor-icons/react";
import { APP_EASE_OUT } from "@/components/ui/app-motion";
import { signInAction, signUpAction } from "@/actions/auth";

export function LoginForm({
  nextPath,
  initialError,
  initialMode = "signin",
}: {
  nextPath: string;
  initialError?: string | null;
  initialMode?: "signin" | "signup";
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError ?? null
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function handleSwitchMode(nextMode: "signin" | "signup") {
    setMode(nextMode);
    setErrorMessage(null);
    setFieldErrors({});
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      const res =
        mode === "signin"
          ? await signInAction({ email, password })
          : await signUpAction({ fullName, email, password });

      if (!res.ok) {
        setErrorMessage(res.error);
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }

      router.push(nextPath || res.data.redirectTo);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Dynamic Heading synced to active tab */}
      <div>
        <h1
          key={mode}
          className="value-swap text-2xl font-medium tracking-[-0.02em] text-[#141916]"
        >
          {mode === "signup" ? "Buat akun SakuRuang" : "Masuk ke SakuRuang"}
        </h1>
        <p className="text-sm text-[#5A655E] mt-1.5 leading-relaxed">
          Gunakan email dan kata sandi untuk membuka ruang keuangan pribadi
          maupun buku kas keluarga Anda.
        </p>
      </div>

      {/* Segmented Switcher: Masuk vs Daftar */}
      <div className="relative grid grid-cols-2 rounded-xl bg-[#F6F7F4] p-1 border border-[#141916]/[0.08]">
        {(["signin", "signup"] as const).map((tab) => {
          const isActive = mode === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => handleSwitchMode(tab)}
              className={`relative z-10 min-h-[44px] rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                isActive
                  ? "text-[#141916]"
                  : "text-[#5A655E] hover:text-[#141916]"
              }`}
            >
              {isActive && (
                <m.span
                  layoutId="auth-mode-pill"
                  transition={{ duration: 0.22, ease: APP_EASE_OUT }}
                  className="absolute inset-0 rounded-lg bg-white border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.05)]"
                />
              )}
              <span className="relative z-10">
                {tab === "signin" ? "Masuk akun" : "Daftar baru"}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {errorMessage && (
          <m.div
            key="auth-error"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: APP_EASE_OUT }}
            role="alert"
            className="rounded-xl bg-[#C83E37]/[0.08] border border-[#C83E37]/20 px-3.5 py-3 text-xs text-[#B3322B] flex items-start gap-2.5"
          >
            <WarningCircle
              size={16}
              weight="regular"
              className="shrink-0 mt-0.5"
            />
            <span>{errorMessage}</span>
          </m.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AnimatePresence initial={false}>
          {mode === "signup" && (
            <m.div
              key="fullname-field"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: APP_EASE_OUT }}
              className="flex flex-col gap-1.5"
            >
              <label
                htmlFor="auth-fullname"
                className="text-xs font-medium text-[#141916]"
              >
                Nama lengkap
              </label>
              <input
                id="auth-fullname"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama Anda"
                className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2.5 text-sm text-[#141916] placeholder:text-[#768079] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52] focus:ring-2 focus:ring-[#0D6E52]/20 transition-colors duration-150"
              />
              {fieldErrors.fullName?.[0] && (
                <p className="text-xs text-[#C83E37]">
                  {fieldErrors.fullName[0]}
                </p>
              )}
            </m.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="auth-email"
            className="text-xs font-medium text-[#141916]"
          >
            Alamat email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2.5 text-sm text-[#141916] placeholder:text-[#768079] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52] focus:ring-2 focus:ring-[#0D6E52]/20 transition-colors duration-150"
          />
          {fieldErrors.email?.[0] && (
            <p className="text-xs text-[#C83E37]">{fieldErrors.email[0]}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="auth-password"
            className="text-xs font-medium text-[#141916]"
          >
            Kata sandi
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={
              mode === "signin" ? "current-password" : "new-password"
            }
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "signin" ? "Kata sandi Anda" : "Minimal 8 karakter"
            }
            className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2.5 text-sm text-[#141916] placeholder:text-[#768079] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52] focus:ring-2 focus:ring-[#0D6E52]/20 transition-colors duration-150"
          />
          {fieldErrors.password?.[0] && (
            <p className="text-xs text-[#C83E37]">{fieldErrors.password[0]}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="group min-h-[46px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] disabled:opacity-60 text-white px-4 py-2.5 text-sm font-medium flex items-center justify-between transition-[background-color,transform,opacity] duration-150 cursor-pointer"
        >
          <span>
            {isPending
              ? "Memproses..."
              : mode === "signin"
              ? "Masuk ke dashboard"
              : "Daftar & buka ruang pribadi"}
          </span>
          <ArrowRight
            size={16}
            weight="regular"
            className="transition-transform duration-150 group-hover:translate-x-0.5"
          />
        </button>
      </form>
    </div>
  );
}
