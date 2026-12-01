"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, m } from "motion/react";
import {
  CaretUpDown,
  Check,
  Plus,
  User,
  UsersThree,
} from "@phosphor-icons/react";
import { switchActiveSpaceAction } from "@/actions/spaces";
import { APP_EASE_OUT } from "@/components/ui/app-motion";
import { useToast } from "@/components/ui/toast";
import type { SpaceWithRole } from "@/lib/types/database";

export function SpaceSwitcher({
  spaces,
  activeSpace,
}: {
  spaces: SpaceWithRole[];
  activeSpace: SpaceWithRole;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSelect(space: SpaceWithRole) {
    setOpen(false);
    if (space.id === activeSpace.id) return;

    startTransition(async () => {
      const res = await switchActiveSpaceAction(space.id);
      if (res && "ok" in res && !res.ok) {
        showToast(res.error ?? "Gagal berpindah ruang.", "error");
        return;
      }
      showToast(`Berpindah ke ${space.name}`, "info");
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={isPending}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`w-full min-h-[44px] rounded-xl bg-white hover:bg-[#EFEFE9]/70 active:scale-[0.99] px-3 py-2 border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)] flex items-center justify-between gap-2.5 transition-[background-color,transform,opacity] duration-150 cursor-pointer ${
          isPending ? "opacity-70" : ""
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-150 ${
              activeSpace.type === "family"
                ? "bg-[#E6F4EF] text-[#0D6E52]"
                : "bg-[#F6F7F4] text-[#5A655E]"
            }`}
          >
            {activeSpace.type === "family" ? (
              <UsersThree size={16} weight="regular" />
            ) : (
              <User size={16} weight="regular" />
            )}
          </div>
          <div className="text-left min-w-0">
            <p className="text-xs font-medium text-[#141916] truncate">
              {isPending ? "Memuat ruang..." : activeSpace.name}
            </p>
            <p className="text-[11px] text-[#768079] truncate">
              {activeSpace.type === "family"
                ? `Ruang keluarga · ${activeSpace.member_count} anggota`
                : "Ruang pribadi"}
            </p>
          </div>
        </div>
        <CaretUpDown
          size={15}
          className={`text-[#768079] shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#0D6E52]" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setOpen(false)}
            />
            <m.div
              role="listbox"
              aria-label="Pilih ruang aktif"
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.18, ease: APP_EASE_OUT }}
              className="absolute left-0 right-0 mt-1.5 z-40 min-w-[240px] max-w-[calc(100vw-2rem)] rounded-xl bg-white p-1.5 border border-[#141916]/[0.1] shadow-[0_12px_28px_rgba(20,25,22,0.1)]"
            >
              <div className="space-y-0.5">
                <div className="px-2.5 py-1.5 text-xs text-[#768079]">
                  Pilih ruang aktif
                </div>
                {spaces.map((sp) => {
                  const isSelected = sp.id === activeSpace.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(sp)}
                      className={`w-full min-h-[44px] rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 text-left transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? "bg-[#E6F4EF] text-[#0D6E52]"
                          : "hover:bg-[#F6F7F4] text-[#141916]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {sp.type === "family" ? (
                          <UsersThree
                            size={16}
                            weight="regular"
                            className="shrink-0"
                          />
                        ) : (
                          <User
                            size={16}
                            weight="regular"
                            className="shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {sp.name}
                          </p>
                          <p className="text-[11px] text-[#768079]">
                            {sp.type === "family"
                              ? `Bersama · ${sp.member_count} anggota`
                              : "Akun pribadi"}
                          </p>
                        </div>
                      </div>
                      {isSelected && <Check size={14} weight="bold" />}
                    </button>
                  );
                })}

                <div className="pt-1 mt-1 border-t border-[#141916]/[0.08]">
                  <Link
                    href="/family"
                    onClick={() => setOpen(false)}
                    className="w-full min-h-[44px] sm:min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0D6E52] hover:bg-[#E6F4EF]/70 flex items-center gap-2 transition-colors duration-150"
                  >
                    <Plus size={14} weight="regular" />
                    <span>Kelola atau undang keluarga</span>
                  </Link>
                </div>
              </div>
            </m.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
