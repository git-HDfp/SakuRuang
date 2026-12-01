"use client";

import { useRef, useState } from "react";
import { m, useInView, useReducedMotion } from "motion/react";
import {
  Calculator,
  ChartBar,
  FileText,
  UsersThree,
  Vault,
  Wallet,
} from "@phosphor-icons/react";
import { EASE_OUT_EXPO } from "./motion-primitives";

interface HubNode {
  id: string;
  x: number;
  title: string;
  shortDesc: string;
  detail: string;
  metric: string;
  anchorHref: string;
  delayMs: number;
  icon: "wallet" | "calculator" | "family" | "budget" | "export";
}

const HUB_NODES: HubNode[] = [
  {
    id: "wallets",
    x: 100,
    title: "Multi-Kantong",
    shortDesc: "Bank, e-wallet & tunai",
    detail:
      "Pindahkan saldo antar rekening sebagai transfer murni tanpa tercatat sebagai pengeluaran ganda.",
    metric: "Beban transfer Rp 0",
    anchorHref: "#fitur",
    delayMs: 0,
    icon: "wallet",
  },
  {
    id: "calculator",
    x: 300,
    title: "Kalkulator",
    shortDesc: "Hitung langsung di kolom",
    detail:
      "Operasi tambah, kurang, kali, dan bagi langsung di kolom nominal saat mencatat struk belanja.",
    metric: "Evaluasi instan aman",
    anchorHref: "#fitur",
    delayMs: 360,
    icon: "calculator",
  },
  {
    id: "family",
    x: 500,
    title: "Ruang Keluarga",
    shortDesc: "Kas bersama & privat",
    detail:
      "Undang pasangan dengan kode 8 karakter untuk kas rumah tangga sementara ruang pribadi tetap tertutup.",
    metric: "Isolasi 100% terpisah",
    anchorHref: "#privasi",
    delayMs: 720,
    icon: "family",
  },
  {
    id: "budgets",
    x: 700,
    title: "Anggaran",
    shortDesc: "Batas aman harian",
    detail:
      "Pantau persentase plafon kategori tiap bulan lengkap dengan estimasi sisa aman per hari.",
    metric: "Peringatan dini 80%",
    anchorHref: "#fitur",
    delayMs: 1080,
    icon: "budget",
  },
  {
    id: "reports",
    x: 900,
    title: "Arsip Laporan",
    shortDesc: "PDF, Excel & CSV",
    detail:
      "Unduh rekap arus kas bulanan dan lampiran struk dalam satu klik untuk arsip rumah tangga.",
    metric: "3 format ekspor",
    anchorHref: "#fitur",
    delayMs: 1440,
    icon: "export",
  },
];

function NodeIcon({
  kind,
  active,
}: {
  kind: HubNode["icon"];
  active: boolean;
}) {
  const className = active ? "text-[#0D6E52]" : "text-[#5A655E]";
  if (kind === "wallet")
    return <Wallet size={20} weight="regular" className={className} />;
  if (kind === "calculator")
    return <Calculator size={20} weight="regular" className={className} />;
  if (kind === "family")
    return <UsersThree size={20} weight="regular" className={className} />;
  if (kind === "budget")
    return <ChartBar size={20} weight="regular" className={className} />;
  return <FileText size={20} weight="regular" className={className} />;
}

export function FlowRoutingHub() {
  const [activeIndex, setActiveIndex] = useState<number>(2);
  const sectionRef = useRef<HTMLDivElement>(null);
  const hasEntered = useInView(sectionRef, { once: true, amount: 0.2 });
  // Live visibility observer pauses infinite radar/pulse animations offscreen
  const isVisible = useInView(sectionRef, { once: false, margin: "80px 0px" });
  const prefersReduced = useReducedMotion();

  const activeNode = HUB_NODES[activeIndex] ?? HUB_NODES[0];

  return (
    <div ref={sectionRef} className={`w-full ${!isVisible ? "anim-paused" : ""}`}>
      {/* Central Hub Medallion */}
      <div className="flex flex-col items-center">
        <div className="relative flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="h-24 w-24 overflow-visible"
            aria-hidden="true"
          >
            {!prefersReduced && (
              <>
                <circle
                  cx="60"
                  cy="60"
                  r="30"
                  fill="none"
                  stroke="#0D6E52"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                  className="net-ring"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="30"
                  fill="none"
                  stroke="#0D6E52"
                  strokeOpacity="0.25"
                  strokeWidth="1"
                  className="net-ring"
                  style={{ animationDelay: "1.4s" }}
                />
              </>
            )}
            <circle
              cx="60"
              cy="60"
              r="30"
              fill="#FFFFFF"
              stroke="rgba(13, 110, 82, 0.28)"
              strokeWidth="1.2"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-11 h-11 rounded-xl bg-[#0D6E52] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(13,110,82,0.22)]">
              <Vault size={22} weight="regular" />
            </div>
          </div>
        </div>
        <span className="mt-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#5A655E]">
          Inti Buku Kas · SakuRuang
        </span>
      </div>

      {/* Mobile Compact Vertical Connector (< sm) */}
      <div className="sm:hidden flex flex-col items-center my-2" aria-hidden="true">
        <div className="h-6 w-px bg-gradient-to-b from-[#0D6E52]/50 to-[#141916]/15" />
        <div className="flex items-center gap-1.5 rounded-full bg-white border border-[#141916]/[0.08] px-3 py-1">
          {HUB_NODES.map((node, idx) => (
            <span
              key={node.id}
              className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                idx === activeIndex
                  ? "w-4 bg-[#0D6E52]"
                  : "w-1.5 bg-[#141916]/20"
              }`}
            />
          ))}
        </div>
        <div className="h-3 w-px bg-[#141916]/15" />
      </div>

      {/* Animated Curved SVG Bezier Connectors (Desktop & Tablet) */}
      <div className="hidden sm:block -mt-1">
        <svg
          viewBox="0 0 1000 175"
          preserveAspectRatio="none"
          className="h-[110px] md:h-[148px] w-full overflow-visible"
          aria-hidden="true"
        >
          {HUB_NODES.map((node, idx) => {
            const pathD = `M 500 0 C 500 84, ${node.x} 84, ${node.x} 175`;
            const isSelected = idx === activeIndex;

            return (
              <g key={node.id}>
                <m.path
                  d={pathD}
                  fill="none"
                  stroke={
                    isSelected
                      ? "rgba(13, 110, 82, 0.48)"
                      : "rgba(20, 25, 22, 0.14)"
                  }
                  strokeWidth={isSelected ? 1.6 : 1}
                  vectorEffect="non-scaling-stroke"
                  initial={{ pathLength: 0 }}
                  animate={hasEntered ? { pathLength: 1 } : undefined}
                  transition={{
                    duration: 0.85,
                    delay: idx * 0.07,
                    ease: EASE_OUT_EXPO,
                  }}
                />
                {!prefersReduced && hasEntered && (
                  <path
                    d={pathD}
                    pathLength={100}
                    fill="none"
                    stroke="#0D6E52"
                    strokeWidth={isSelected ? 2.4 : 1.6}
                    strokeOpacity={isSelected ? 0.95 : 0.55}
                    vectorEffect="non-scaling-stroke"
                    className="route-flow"
                    style={{ animationDelay: `${node.delayMs}ms` }}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* 5 Branch Nodes */}
      <div className="mt-1 sm:mt-0 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {HUB_NODES.map((node, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <m.button
              key={node.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              onMouseEnter={() => setActiveIndex(idx)}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.48,
                delay: 0.14 + idx * 0.05,
                ease: EASE_OUT_EXPO,
              }}
              className={`group min-h-[44px] rounded-xl p-3.5 sm:p-4 text-center flex flex-col items-center gap-2 border transition-[background-color,border-color,box-shadow,transform] duration-200 cursor-pointer ${
                isSelected
                  ? "bg-white border-[#0D6E52]/35 shadow-[0_10px_28px_rgba(20,25,22,0.06)] motion-safe:-translate-y-0.5"
                  : "bg-[#F6F7F4]/80 border-[#141916]/[0.08] hover:bg-white hover:border-[#141916]/[0.16]"
              } ${idx === 4 ? "col-span-2 sm:col-span-1" : ""}`}
            >
              <span
                className={`w-10 h-10 rounded-lg flex items-center justify-center transition-[background-color,transform] duration-200 ${
                  isSelected
                    ? "bg-[#E6F4EF] scale-105"
                    : "bg-white border border-[#141916]/[0.06] group-hover:scale-105"
                }`}
              >
                <NodeIcon kind={node.icon} active={isSelected} />
              </span>
              <span
                className={`text-xs sm:text-[13px] font-semibold tracking-tight transition-colors ${
                  isSelected
                    ? "text-[#141916]"
                    : "text-[#5A655E] group-hover:text-[#141916]"
                }`}
              >
                {node.title}
              </span>
              <span className="text-[11px] text-[#768079] leading-snug">
                {node.shortDesc}
              </span>
            </m.button>
          );
        })}
      </div>

      {/* Live Detail Strip synced to active node */}
      <div className="mt-5 rounded-xl bg-white border border-[#141916]/[0.08] px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div key={activeNode.id} className="value-swap space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#0D6E52]">
              0{activeIndex + 1} · {activeNode.title}
            </span>
            <span className="h-1 w-1 rounded-full bg-[#141916]/25" />
            <span className="font-mono text-[11px] text-[#5A655E]">
              {activeNode.metric}
            </span>
          </div>
          <p className="text-sm text-[#5A655E] leading-relaxed">
            {activeNode.detail}
          </p>
        </div>

        <a
          href={activeNode.anchorHref}
          className="ulink shrink-0 self-start sm:self-center min-h-[44px] sm:min-h-0 inline-flex items-center text-xs font-medium text-[#141916] hover:text-[#0D6E52]"
        >
          Lihat modul →
        </a>
      </div>
    </div>
  );
}
