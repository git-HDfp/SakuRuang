"use client";

import { useEffect, useState } from "react";
import { DownloadSimple, Receipt, WarningCircle } from "@phosphor-icons/react";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { SkeletonBlock } from "@/components/ui/empty-state";
import { createReceiptSignedUrl } from "@/lib/supabase/receipts";
import { formatDateID, formatIDR } from "@/lib/format";
import type { TransactionWithRelations } from "@/lib/types/database";

export function ReceiptPreviewModal({
  transaction,
  onClose,
}: {
  transaction: TransactionWithRelations | null;
  onClose: () => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const path = transaction?.receipt_path;

    if (!path) {
      setSignedUrl(null);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSignedUrl(null);

    createReceiptSignedUrl(path, 3600)
      .then((url) => {
        if (!active) return;
        if (!url) {
          setErrorMsg(
            "Foto nota tidak dapat dimuat. Pastikan file masih ada di Supabase Storage."
          );
        } else {
          setSignedUrl(url);
        }
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg("Gagal mengambil tautan foto nota.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [transaction]);

  async function handleDownloadImage() {
    if (!signedUrl || !transaction) return;
    try {
      const res = await fetch(signedUrl);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const ext = blob.type.includes("png")
        ? "png"
        : blob.type.includes("webp")
        ? "webp"
        : "jpg";
      const safeTitle = (
        transaction.note ||
        transaction.category_name ||
        "nota"
      )
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 32);
      const anchor = document.createElement("a");
      anchor.href = objUrl;
      anchor.download = `Nota-${transaction.occurred_at}-${safeTitle}.${ext}`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
    } catch {
      window.open(signedUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <ModalSheet
      open={Boolean(transaction)}
      onClose={onClose}
      title="Bukti & foto nota"
      subtitle={
        transaction
          ? `${transaction.note || transaction.category_name} · ${formatDateID(
              transaction.occurred_at
            )}`
          : undefined
      }
      maxWidth="max-w-xl"
    >
      {transaction && (
        <div className="space-y-4">
          {/* Summary Bar */}
          <div className="rounded-xl bg-[#F6F7F4] p-3.5 border border-[#141916]/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-medium text-[#141916] truncate">
                {transaction.category_name} · {transaction.wallet_name}
              </p>
              <p className="text-[11px] text-[#768079]">
                Dicatat oleh {transaction.creator_name} ·{" "}
                {formatDateID(transaction.occurred_at)}
              </p>
            </div>
            <span
              className={`font-mono text-sm font-medium tabular-nums ${
                transaction.type === "income"
                  ? "text-[#0D6E52]"
                  : transaction.type === "expense"
                  ? "text-[#C83E37]"
                  : "text-[#141916]"
              }`}
            >
              {transaction.type === "income"
                ? `+${formatIDR(transaction.amount)}`
                : transaction.type === "expense"
                ? `-${formatIDR(transaction.amount)}`
                : formatIDR(transaction.amount)}
            </span>
          </div>

          {/* Keterangan Bukti */}
          {transaction.receipt_note && (
            <div className="rounded-xl bg-[#EFF5F2] border border-[#0D6E52]/[0.14] px-3.5 py-2.5 flex items-start gap-2.5">
              <Receipt
                size={16}
                weight="regular"
                className="text-[#0D6E52] shrink-0 mt-0.5"
              />
              <div className="text-xs">
                <span className="text-[#5A655E] block text-[11px]">
                  Keterangan bukti
                </span>
                <p className="font-medium text-[#141916] mt-0.5">
                  {transaction.receipt_note}
                </p>
              </div>
            </div>
          )}

          {/* Image Area */}
          {loading ? (
            <SkeletonBlock className="h-[320px] w-full" />
          ) : errorMsg ? (
            <div
              role="alert"
              className="rounded-xl bg-[#C83E37]/[0.08] border border-[#C83E37]/20 p-4 text-xs text-[#B3322B] flex items-center gap-2"
            >
              <WarningCircle size={16} weight="regular" className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : signedUrl ? (
            <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.08] p-2 flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={signedUrl}
                alt={
                  transaction.receipt_note ||
                  `Foto nota ${transaction.note || transaction.category_name}`
                }
                className="max-h-[420px] w-auto rounded-lg object-contain"
              />
            </div>
          ) : null}

          {signedUrl && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDownloadImage}
                className="min-h-[40px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-medium inline-flex items-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
              >
                <DownloadSimple size={15} weight="regular" />
                <span>Unduh foto nota</span>
              </button>
            </div>
          )}
        </div>
      )}
    </ModalSheet>
  );
}
