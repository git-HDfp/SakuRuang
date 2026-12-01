"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  CaretUpDown,
  Check,
  Plus,
  User,
  UsersThree,
} from "@phosphor-icons/react";
import { switchActiveSpaceAction } from "@/actions/spaces";
import type { SpaceWithRole } from "@/lib/types/database";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SpaceSwitcher({
  spaces,
  activeSpace,
}: {
  spaces: SpaceWithRole[];
  activeSpace: SpaceWithRole;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSelect(spaceId: string) {
    setOpen(false);
    if (spaceId === activeSpace.id) return;

    startTransition(async () => {
      await switchActiveSpaceAction(spaceId);
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={isPending}
        className="w-full min-h-[44px] rounded-xl bg-white hover:bg-[#EFEFE9]/70 px-3 py-2 border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)] flex items-center justify-between gap-2.5 transition-colors duration-150 cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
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
              {activeSpace.name}
            </p>
            <p className="text-[11px] text-[#768079] truncate">
              {activeSpace.type === "family"
                ? `Ruang keluarga · ${activeSpace.member_count} anggota`
                : "Ruang pribadi"}
            </p>
          </div>
        </div>
        <CaretUpDown size={15} className="text-[#768079] shrink-0" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="absolute left-0 right-0 mt-1.5 z-40 min-w-[240px] rounded-xl bg-white p-1.5 border border-[#141916]/[0.1] shadow-[0_8px_24px_rgba(20,25,22,0.08)]"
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
                      onClick={() => handleSelect(sp.id)}
                      className={`w-full min-h-[40px] rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 text-left transition-colors duration-150 cursor-pointer ${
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
                      {isSelected && <Check size={14} weight="regular" />}
                    </button>
                  );
                })}

                <div className="pt-1 mt-1 border-t border-[#141916]/[0.08]">
                  <Link
                    href="/family"
                    onClick={() => setOpen(false)}
                    className="w-full min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0D6E52] hover:bg-[#E6F4EF]/70 flex items-center gap-2 transition-colors duration-150"
                  >
                    <Plus size={14} weight="regular" />
                    <span>Kelola atau undang keluarga</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
