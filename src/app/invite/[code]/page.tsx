import Link from "next/link";
import { UsersThree, Vault, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import {
  getCurrentUserProfile,
  getInvitePreviewByCode,
} from "@/lib/data/repository";
import { formatDateID } from "@/lib/format";
import { AcceptInviteClient } from "./accept-invite-client";

export default async function InviteCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const [{ profile }, invitePreview] = await Promise.all([
    getCurrentUserProfile(),
    getInvitePreviewByCode(code),
  ]);

  const cleanCode = code.trim().toUpperCase();
  const isExpired =
    invitePreview && new Date(invitePreview.expires_at).getTime() < Date.now();
  const isRevoked = Boolean(invitePreview?.revoked_at);
  const isFull =
    invitePreview && invitePreview.used_count >= invitePreview.max_uses;
  const isValid = Boolean(
    invitePreview && !isExpired && !isRevoked && !isFull
  );
  const needsAuthToVerify = !profile && !invitePreview;

  return (
    <main className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center">
            <Vault size={18} weight="regular" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight block leading-none">
              SakuRuang
            </span>
            <span className="text-xs text-[#5A655E] mt-1 block">
              Undangan ruang keluarga
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 md:p-8 border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)] text-center space-y-5">
          {needsAuthToVerify ? (
            <>
              <div className="w-11 h-11 rounded-xl bg-[#E6F4EF] text-[#0D6E52] flex items-center justify-center mx-auto">
                <UsersThree size={22} weight="regular" />
              </div>
              <div>
                <span className="font-mono text-xs text-[#5A655E]">
                  Kode {cleanCode}
                </span>
                <h1 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[#141916]">
                  Undangan Ruang Keluarga
                </h1>
                <p className="text-xs text-[#5A655E] mt-1.5 leading-relaxed">
                  Masuk atau daftar akun SakuRuang terlebih dahulu untuk
                  memverifikasi kode undangan dan bergabung ke ruang keluarga.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <Link
                  href={`/login?next=${encodeURIComponent(
                    `/invite/${cleanCode}`
                  )}`}
                  className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-4 py-2.5 text-xs font-medium flex items-center justify-center transition-colors"
                >
                  Masuk akun
                </Link>
                <Link
                  href={`/login?mode=signup&next=${encodeURIComponent(
                    `/invite/${cleanCode}`
                  )}`}
                  className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.1] px-4 py-2.5 text-xs font-medium flex items-center justify-center transition-colors"
                >
                  Daftar baru
                </Link>
              </div>
            </>
          ) : !invitePreview || !isValid ? (
            <>
              <div className="w-11 h-11 rounded-xl bg-[#C83E37]/[0.08] text-[#C83E37] flex items-center justify-center mx-auto">
                <WarningCircle size={22} weight="regular" />
              </div>
              <div>
                <h1 className="text-xl font-medium text-[#141916]">
                  Kode undangan tidak berlaku
                </h1>
                <p className="text-xs text-[#5A655E] mt-1.5 leading-relaxed">
                  Kode <span className="font-mono font-medium">{code}</span>{" "}
                  tidak ditemukan, sudah dicabut, atau telah melewati batas
                  waktu pemakaian.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-5 py-2.5 text-xs font-medium transition-colors"
              >
                Kembali ke beranda
              </Link>
            </>
          ) : (
            <>
              <div className="w-11 h-11 rounded-xl bg-[#E6F4EF] text-[#0D6E52] flex items-center justify-center mx-auto">
                <UsersThree size={22} weight="regular" />
              </div>

              <div>
                <span className="font-mono text-xs text-[#5A655E]">
                  Kode {invitePreview.code}
                </span>
                <h1 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[#141916]">
                  {invitePreview.space_name}
                </h1>
                <p className="text-xs text-[#5A655E] mt-1.5">
                  Diundang oleh{" "}
                  <span className="font-medium text-[#141916]">
                    {invitePreview.inviter_name}
                  </span>{" "}
                  · Berlaku hingga {formatDateID(invitePreview.expires_at)}
                </p>
              </div>

              {profile ? (
                <AcceptInviteClient
                  code={invitePreview.code}
                  userName={profile.full_name}
                />
              ) : (
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-[#5A655E] leading-relaxed">
                    Masuk atau daftar akun SakuRuang terlebih dahulu untuk
                    bergabung ke ruang keluarga ini.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Link
                      href={`/login?next=${encodeURIComponent(
                        `/invite/${invitePreview.code}`
                      )}`}
                      className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-4 py-2.5 text-xs font-medium flex items-center justify-center transition-colors"
                    >
                      Masuk akun
                    </Link>
                    <Link
                      href={`/login?mode=signup&next=${encodeURIComponent(
                        `/invite/${invitePreview.code}`
                      )}`}
                      className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.1] px-4 py-2.5 text-xs font-medium flex items-center justify-center transition-colors"
                    >
                      Daftar baru
                    </Link>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
