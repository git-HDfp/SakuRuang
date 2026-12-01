"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  m,
  useMotionValueEvent,
  useScroll,
} from "motion/react";
import { ArrowRight, Vault } from "@phosphor-icons/react";
import { EASE_OUT_EXPO } from "./motion-primitives";

export function LandingHeader({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [showHeaderCta, setShowHeaderCta] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrolledRef = useRef(false);
  const ctaRef = useRef(false);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (latest) => {
    const nextScrolled = latest > 24;
    if (nextScrolled !== scrolledRef.current) {
      scrolledRef.current = nextScrolled;
      setIsScrolled(nextScrolled);
    }

    const nextCta = latest > 320;
    if (nextCta !== ctaRef.current) {
      ctaRef.current = nextCta;
      setShowHeaderCta(nextCta);
    }
  });

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 h-16 transition-[background-color,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isScrolled || mobileMenuOpen
          ? "bg-[#F6F7F4]/95 md:backdrop-blur-sm border-b border-[#141916]/[0.08]"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 min-h-[44px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-8 h-8 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center transition-transform duration-300 hover:scale-105">
            <Vault size={18} weight="regular" />
          </div>
          <span className="text-base font-semibold tracking-tight text-[#141916]">
            SakuRuang
          </span>
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm text-[#5A655E]"
        >
          <a href="#manifesto" className="ulink hover:text-[#141916]">
            Kenapa SakuRuang
          </a>
          <a href="#ekosistem" className="ulink hover:text-[#141916]">
            Arsitektur
          </a>
          <a href="#fitur" className="ulink hover:text-[#141916]">
            Fitur
          </a>
          <a href="#alur" className="ulink hover:text-[#141916]">
            Cara kerja
          </a>
          <a href="#privasi" className="ulink hover:text-[#141916]">
            Privasi ruang
          </a>
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {isLoggedIn ? (
            <Link
              href="/dashboard"
              className="min-h-[44px] sm:min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-medium transition-[background-color,transform] duration-200 whitespace-nowrap"
            >
              <span>Buka dashboard</span>
              <ArrowRight size={14} weight="regular" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:inline-block ulink text-sm font-medium text-[#5A655E] hover:text-[#141916]"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className={`min-h-[44px] sm:min-h-[40px] inline-flex items-center gap-1.5 sm:gap-2 rounded-full px-4 py-2 text-xs font-medium transition-[background-color,color,transform,box-shadow] duration-300 active:scale-[0.98] whitespace-nowrap ${
                  showHeaderCta
                    ? "bg-[#0D6E52] hover:bg-[#095740] text-white shadow-[0_6px_18px_rgba(13,110,82,0.2)]"
                    : "bg-[#141916] hover:bg-[#0D6E52] text-white"
                }`}
              >
                <span>Mulai gratis</span>
                <ArrowRight size={14} weight="regular" />
              </Link>
            </>
          )}

          {/* Mobile 2-line Morphing Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileMenuOpen}
            className="relative h-11 w-11 md:hidden flex items-center justify-center rounded-lg text-[#141916] cursor-pointer shrink-0"
          >
            <span
              className={`absolute left-2.5 right-2.5 h-[1.5px] bg-[#141916] transition-transform duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                mobileMenuOpen
                  ? "top-1/2 -translate-y-1/2 rotate-45"
                  : "top-[17px]"
              }`}
            />
            <span
              className={`absolute left-2.5 right-2.5 h-[1.5px] bg-[#141916] transition-transform duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                mobileMenuOpen
                  ? "top-1/2 -translate-y-1/2 -rotate-45"
                  : "top-[25px]"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Panel (no heavy backdrop-blur on mobile) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <m.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            className="md:hidden bg-[#F6F7F4] border-b border-[#141916]/[0.08] shadow-[0_12px_28px_rgba(20,25,22,0.08)] px-4 py-4"
          >
            <nav className="flex flex-col gap-1">
              {[
                { href: "#manifesto", label: "01 — Kenapa SakuRuang" },
                { href: "#ekosistem", label: "02 — Arsitektur" },
                { href: "#fitur", label: "03 — Fungsi utama" },
                { href: "#alur", label: "04 — Cara kerja" },
                { href: "#privasi", label: "05 — Privasi ruang" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[#141916] hover:bg-white transition-colors"
                >
                  {item.label}
                </a>
              ))}
              {!isLoggedIn && (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[#0D6E52] hover:bg-white transition-colors"
                >
                  Masuk ke akun →
                </Link>
              )}
            </nav>
          </m.div>
        )}
      </AnimatePresence>
    </header>
  );
}
