"use client";

import { useMemo, useState } from "react";
import {
  CalendarBlank,
  ChartPieSlice,
  CheckCircle,
  Clock,
  DownloadSimple,
  FileCsv,
  FileXls,
  FolderSimple,
  Printer,
  Receipt,
  UserCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { formatIDR, getCurrentMonthKey } from "@/lib/format";
import { reportFilterSchema } from "@/lib/validators";
import {
  buildFinancialReportPayload,
  generateReportCsvContent,
  generateReportExcelContent,
  generateReportHtmlDocument,
  triggerBlobDownload,
  triggerBrowserFileDownload,
  triggerPrintHtmlReport,
} from "@/lib/reports/exporter";
import { buildZipArchiveBlob, type ZipEntryInput } from "@/lib/reports/zip-builder";
import {
  createReceiptSignedUrlsMap,
  fetchReceiptAsBytesAndDataUrl,
} from "@/lib/supabase/receipts";
import type {
  DebtRecord,
  ReportPeriodMode,
  TransactionWithRelations,
  Wallet,
} from "@/lib/types/database";

export function ReportDownloadModal({
  open,
  onClose,
  accountName,
  accountEmail,
  spaceName,
  spaceType,
  transactions,
  wallets,
  debts = [],
  defaultMonth,
}: {
  open: boolean;
  onClose: () => void;
  accountName?: string;
  accountEmail?: string;
  spaceName: string;
  spaceType: "personal" | "family";
  transactions: TransactionWithRelations[];
  wallets: Pick<Wallet, "id" | "name" | "balance">[];
  debts?: DebtRecord[];
  defaultMonth?: string;
}) {
  const latestTxDate = useMemo(() => {
    if (transactions.length === 0) {
      return new Date().toISOString().slice(0, 10);
    }
    return transactions
      .map((t) => t.occurred_at.slice(0, 10))
      .sort((a, b) => b.localeCompare(a))[0];
  }, [transactions]);

  const earliestTxDate = useMemo(() => {
    if (transactions.length === 0) {
      return new Date().toISOString().slice(0, 10);
    }
    return transactions
      .map((t) => t.occurred_at.slice(0, 10))
      .sort((a, b) => a.localeCompare(b))[0];
  }, [transactions]);

  const [mode, setMode] = useState<ReportPeriodMode>("monthly");
  const [weekAnchorDate, setWeekAnchorDate] = useState<string>(latestTxDate);
  const [month, setMonth] = useState<string>(
    defaultMonth || latestTxDate.slice(0, 7) || getCurrentMonthKey()
  );
  const [startDate, setStartDate] = useState<string>(earliestTxDate);
  const [endDate, setEndDate] = useState<string>(latestTxDate);
  const [includeReceipts, setIncludeReceipts] = useState<boolean>(true);
  const [exportingStatus, setExportingStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);

  const reportPayload = useMemo(() => {
    return buildFinancialReportPayload({
      accountName,
      accountEmail,
      spaceName,
      spaceType,
      filter: {
        mode,
        weekAnchorDate,
        month,
        startDate,
        endDate,
      },
      transactions,
      wallets,
      debts,
    });
  }, [
    accountName,
    accountEmail,
    spaceName,
    spaceType,
    mode,
    weekAnchorDate,
    month,
    startDate,
    endDate,
    transactions,
    wallets,
    debts,
  ]);

  const receiptCount = reportPayload.receiptAttachments.length;

  const maxFlow = Math.max(
    1,
    reportPayload.totalIncome,
    reportPayload.totalExpense
  );
  const incomeWidthPct = Math.round(
    (reportPayload.totalIncome / maxFlow) * 100
  );
  const expenseWidthPct = Math.round(
    (reportPayload.totalExpense / maxFlow) * 100
  );

  function validateBeforeExport(): boolean {
    setErrorMessage(null);
    const parsed = reportFilterSchema.safeParse({
      mode,
      weekAnchorDate,
      month,
      startDate,
      endDate,
    });
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Rentang tanggal laporan tidak valid"
      );
      return false;
    }
    return true;
  }

  function handleDownloadExcel() {
    if (!validateBeforeExport()) return;
    const xls = generateReportExcelContent(reportPayload);
    const slug = spaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const filename = `Laporan-SakuRuang-${slug}-${reportPayload.startDate}-sd-${reportPayload.endDate}.xls`;
    triggerBrowserFileDownload({
      filename,
      content: xls,
      mimeType: "application/vnd.ms-excel;charset=utf-8",
    });
    setDownloadedNotice(`Laporan Excel berhasil diunduh (${filename})`);
  }

  async function handlePrintPdf() {
    if (!validateBeforeExport()) return;
    setErrorMessage(null);

    try {
      let receiptImageMap: Map<string, string> | undefined;
      if (includeReceipts && receiptCount > 0) {
        setExportingStatus(`Memuat ${receiptCount} foto nota untuk dicetak...`);
        const paths = reportPayload.receiptAttachments.map(
          (a) => a.receiptPath
        );
        receiptImageMap = await createReceiptSignedUrlsMap(paths, 3600);
      }

      triggerPrintHtmlReport(reportPayload, {
        includeReceipts,
        receiptImageMap,
      });

      setDownloadedNotice(
        includeReceipts && receiptCount > 0
          ? `Membuka laporan siap cetak PDF beserta ${receiptCount} lampiran foto nota.`
          : "Membuka laporan lengkap siap cetak PDF."
      );
    } catch {
      setErrorMessage("Gagal memuat sebagian foto nota untuk dicetak.");
    } finally {
      setExportingStatus(null);
    }
  }

  function handleDownloadCsv() {
    if (!validateBeforeExport()) return;
    const csv = generateReportCsvContent(reportPayload);
    const slug = spaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const filename = `Mutasi-SakuRuang-${slug}-${reportPayload.startDate}-sd-${reportPayload.endDate}.csv`;
    triggerBrowserFileDownload({
      filename,
      content: csv,
      mimeType: "text/csv;charset=utf-8",
    });
    setDownloadedNotice(`File CSV berhasil diunduh (${filename})`);
  }

  async function handleDownloadArchiveZip() {
    if (!validateBeforeExport()) return;
    setErrorMessage(null);
    setDownloadedNotice(null);

    const slug = spaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const folderName = `Arsip-SakuRuang-${slug}-${reportPayload.startDate}-sd-${reportPayload.endDate}`;

    try {
      setExportingStatus(
        receiptCount > 0
          ? `Mengunduh & mengemas ${receiptCount} foto nota ke dalam folder ZIP...`
          : "Mengemas paket arsip laporan..."
      );

      const entries: ZipEntryInput[] = [];
      const embeddedDataUrlMap = new Map<string, string>();
      let loadedPhotos = 0;

      if (receiptCount > 0) {
        const paths = reportPayload.receiptAttachments.map(
          (a) => a.receiptPath
        );
        const signedMap = await createReceiptSignedUrlsMap(paths, 3600);

        await Promise.all(
          reportPayload.receiptAttachments.map(async (att) => {
            const url = signedMap.get(att.receiptPath);
            if (!url) return;
            const fetched = await fetchReceiptAsBytesAndDataUrl(url);
            if (!fetched) return;
            loadedPhotos += 1;
            embeddedDataUrlMap.set(att.receiptPath, fetched.dataUrl);
            entries.push({
              path: `${folderName}/nota/${att.archiveFilename}`,
              data: fetched.bytes,
            });
          })
        );
      }

      const standaloneHtml = generateReportHtmlDocument(reportPayload, {
        includeReceipts: true,
        receiptImageMap: embeddedDataUrlMap,
      });
      const csvContent = generateReportCsvContent(reportPayload);
      const readmeText = [
        `ARSIP LAPORAN & FOTO NOTA SAKURUANG`,
        `===================================`,
        `Ruang     : ${reportPayload.spaceName} (${reportPayload.spaceTypeLabel})`,
        `Periode   : ${reportPayload.periodLabel}`,
        `Referensi : ${reportPayload.reportId}`,
        `Dicetak   : ${reportPayload.generatedTimestamp}`,
        ``,
        `Isi folder ini siap diunggah langsung ke Google Drive atau disimpan lokal:`,
        `1. 00-Laporan-Cetak-Dengan-Nota.html — Buka di browser untuk melihat/cetak PDF lengkap dengan seluruh foto nota (bekerja offline).`,
        `2. 00-Mutasi-Transaksi.csv — Data tabel mutasi lengkap dengan kode nota dan keterangan bukti.`,
        `3. nota/ — Seluruh file foto nota (${loadedPhotos} gambar) yang sudah dinamai sesuai urutan & tanggal transaksi.`,
      ].join("\r\n");

      entries.unshift(
        {
          path: `${folderName}/00-Laporan-Cetak-Dengan-Nota.html`,
          data: standaloneHtml,
        },
        {
          path: `${folderName}/00-Mutasi-Transaksi.csv`,
          data: csvContent,
        },
        {
          path: `${folderName}/README-Arsip.txt`,
          data: readmeText,
        }
      );

      const zipBlob = buildZipArchiveBlob(entries);
      triggerBlobDownload(`${folderName}.zip`, zipBlob);

      setDownloadedNotice(
        `Paket folder arsip berhasil diunduh (${folderName}.zip · ${loadedPhotos} foto nota siap simpan ke Google Drive).`
      );
    } catch {
      setErrorMessage("Gagal membuat paket folder arsip ZIP.");
    } finally {
      setExportingStatus(null);
    }
  }

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={`Laporan & arsip nota · ${spaceName}`}
      subtitle="Cetak PDF beserta lampiran foto nota atau unduh paket folder ZIP siap simpan ke Google Drive."
    >
      <div className="space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#C83E37]/[0.08] border border-[#C83E37]/20 px-3.5 py-2.5 text-xs text-[#B3322B] flex items-center gap-2"
          >
            <WarningCircle size={16} weight="regular" className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {downloadedNotice && (
          <div
            role="status"
            className="rounded-xl bg-[#E6F4EF] border border-[#0D6E52]/20 px-3.5 py-2.5 text-xs text-[#0D6E52] flex items-center gap-2"
          >
            <CheckCircle size={16} weight="regular" className="shrink-0" />
            <span>{downloadedNotice}</span>
          </div>
        )}

        {/* Period Mode Selector */}
        <div>
          <span className="text-xs font-medium text-[#141916] block mb-2">
            1. Pilih rentang periode laporan
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "weekly", label: "Mingguan (7 hari)" },
                { id: "monthly", label: "Bulanan" },
                { id: "custom", label: "Rentang tanggal" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setMode(opt.id);
                  setErrorMessage(null);
                  setDownloadedNotice(null);
                }}
                className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  mode === opt.id
                    ? "bg-[#0D6E52] text-white"
                    : "bg-[#F6F7F4] text-[#5A655E] hover:text-[#141916] border border-[#141916]/[0.08]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date Input Controls by Mode */}
        {mode === "weekly" && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="report-week-end"
              className="text-xs font-medium text-[#141916]"
            >
              Tanggal akhir minggu (7 hari ke belakang)
            </label>
            <input
              id="report-week-end"
              type="date"
              value={weekAnchorDate}
              onChange={(e) => setWeekAnchorDate(e.target.value)}
              className="min-h-[40px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2 text-xs font-mono text-[#141916] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52]"
            />
          </div>
        )}

        {mode === "monthly" && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="report-month-picker"
              className="text-xs font-medium text-[#141916]"
            >
              Pilih bulan laporan
            </label>
            <input
              id="report-month-picker"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="min-h-[40px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2 text-xs font-mono text-[#141916] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52]"
            />
          </div>
        )}

        {mode === "custom" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="report-start-date"
                className="text-xs font-medium text-[#141916]"
              >
                Dari tanggal
              </label>
              <input
                id="report-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[40px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2 text-xs font-mono text-[#141916] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="report-end-date"
                className="text-xs font-medium text-[#141916]"
              >
                Sampai tanggal
              </label>
              <input
                id="report-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="min-h-[40px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2 text-xs font-mono text-[#141916] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52]"
              />
            </div>
          </div>
        )}

        {/* Executive Masthead & Visual Diagram Preview */}
        <div className="rounded-xl bg-[#F6F7F4] p-4 border border-[#141916]/[0.08] space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#141916]/[0.08] text-xs">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 font-medium text-[#141916]">
                <UserCircle
                  size={15}
                  weight="regular"
                  className="text-[#5A655E]"
                />
                <span>
                  {reportPayload.accountName} ({reportPayload.accountEmail})
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#768079]">
                <CalendarBlank size={13} />
                <span>
                  {reportPayload.periodLabel} · {reportPayload.totalDays} hari
                </span>
              </div>
            </div>

            <div className="text-right space-y-0.5">
              <span className="font-mono text-[11px] font-medium text-[#0D6E52] block">
                {reportPayload.reportId}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#768079]">
                <Clock size={12} />
                {reportPayload.generatedTimestamp}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#141916] flex items-center gap-1.5">
                <ChartPieSlice
                  size={15}
                  weight="regular"
                  className="text-[#5A655E]"
                />
                Ringkasan arus kas
              </span>
              <span className="font-mono text-[11px] text-[#0D6E52] tabular-nums">
                {reportPayload.healthStatus.label} · {reportPayload.savingsRate}%
              </span>
            </div>

            <div className="rounded-lg bg-white p-3 border border-[#141916]/[0.06] space-y-2.5">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#5A655E]">Uang masuk</span>
                  <span className="font-mono font-medium text-[#0D6E52] tabular-nums">
                    +{formatIDR(reportPayload.totalIncome)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFEFE9] overflow-hidden">
                  <div
                    style={{ width: `${incomeWidthPct}%` }}
                    className="h-full rounded-full bg-[#0D6E52]"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#5A655E]">
                    Uang keluar ·{" "}
                    <span className="font-mono tabular-nums">
                      {formatIDR(reportPayload.avgDailyExpense)}/hr
                    </span>
                  </span>
                  <span className="font-mono font-medium text-[#C83E37] tabular-nums">
                    -{formatIDR(reportPayload.totalExpense)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFEFE9] overflow-hidden">
                  <div
                    style={{ width: `${expenseWidthPct}%` }}
                    className="h-full rounded-full bg-[#C83E37]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#141916]/[0.06] flex items-center justify-between text-xs">
                <span className="font-medium text-[#141916]">
                  Selisih bersih ({reportPayload.transactionCount} mutasi)
                </span>
                <span className="font-mono font-medium text-[#141916] tabular-nums">
                  {formatIDR(reportPayload.netCashflow)}
                </span>
              </div>

              <div className="pt-2 border-t border-[#141916]/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A655E]">
                <span>
                  Kebutuhan{" "}
                  <strong className="font-mono text-[#0D6E52] tabular-nums">
                    {reportPayload.needsWantsSummary.needsShareOfExpense}%
                  </strong>{" "}
                  · Keinginan{" "}
                  <strong className="font-mono text-[#9C5C0E] tabular-nums">
                    {reportPayload.needsWantsSummary.wantsShareOfExpense}%
                  </strong>
                </span>
                <span>
                  Utang/Piutang di laporan:{" "}
                  <strong className="font-mono text-[#141916] tabular-nums">
                    {reportPayload.debtSummary.items.length} catatan
                  </strong>
                  {reportPayload.debtSummary.activeCount > 0
                    ? ` (${reportPayload.debtSummary.activeCount} aktif)`
                    : ""}
                </span>
              </div>
            </div>
          </div>

          {/* Receipt Attachments Notice & Toggle */}
          <div className="rounded-lg bg-white p-3 border border-[#141916]/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Receipt
                size={16}
                weight="regular"
                className="text-[#0D6E52] shrink-0 mt-0.5"
              />
              <div>
                <p className="text-xs font-medium text-[#141916]">
                  {receiptCount > 0
                    ? `${receiptCount} foto nota ditemukan pada periode ini`
                    : "Belum ada foto nota pada periode ini"}
                </p>
                <p className="text-[11px] text-[#768079]">
                  {receiptCount > 0
                    ? "Bisa ikut dicetak di PDF atau diunduh dalam folder ZIP siap Google Drive"
                    : "Tambahkan foto nota saat mencatat transaksi agar muncul otomatis di rekap"}
                </p>
              </div>
            </div>

            {receiptCount > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#141916] shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeReceipts}
                  onChange={(e) => setIncludeReceipts(e.target.checked)}
                  className="w-4 h-4 accent-[#0D6E52] rounded"
                />
                <span>Lampirkan</span>
              </label>
            )}
          </div>
        </div>

        {/* Export Format Buttons */}
        <div className="space-y-2.5">
          <span className="text-xs font-medium text-[#141916] block">
            2. Cetak atau unduh arsip laporan
          </span>

          {exportingStatus && (
            <p className="text-xs font-mono text-[#0D6E52]">
              {exportingStatus}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={Boolean(exportingStatus)}
              onClick={handlePrintPdf}
              className="min-h-[44px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] disabled:opacity-60 text-white px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 transition-[background-color,transform,opacity] duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Printer size={16} weight="regular" />
                <span>
                  {includeReceipts && receiptCount > 0
                    ? `Cetak PDF + ${receiptCount} nota`
                    : "Cetak / simpan PDF"}
                </span>
              </span>
              <DownloadSimple size={15} weight="regular" />
            </button>

            <button
              type="button"
              disabled={Boolean(exportingStatus)}
              onClick={handleDownloadArchiveZip}
              className="min-h-[44px] rounded-lg bg-[#141916] hover:bg-[#262E29] active:scale-[0.98] disabled:opacity-60 text-white px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 transition-[background-color,transform,opacity] duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FolderSimple size={16} weight="regular" />
                <span>Folder nota & laporan (.ZIP)</span>
              </span>
              <DownloadSimple size={15} weight="regular" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={Boolean(exportingStatus)}
              onClick={handleDownloadExcel}
              className="min-h-[40px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] border border-[#141916]/[0.08] px-3.5 py-2 text-xs font-medium flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <FileXls size={16} weight="regular" className="text-[#0D6E52]" />
              <span>Unduh Excel (.XLS)</span>
            </button>

            <button
              type="button"
              disabled={Boolean(exportingStatus)}
              onClick={handleDownloadCsv}
              className="min-h-[40px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] border border-[#141916]/[0.08] px-3.5 py-2 text-xs font-medium flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <FileCsv size={16} weight="regular" className="text-[#0D6E52]" />
              <span>Unduh CSV (.CSV)</span>
            </button>
          </div>
        </div>
      </div>
    </ModalSheet>
  );
}
