"use server";

import { revalidatePath } from "next/cache";
import { createCategorySchema, updateCategorySchema } from "@/lib/validators";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserProfile } from "@/lib/data/repository";
import type {
  ActionResult,
  CategoryType,
  ExpenseNature,
} from "@/lib/types/database";

function isMissingExpenseNatureError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  return (error.message ?? "").toLowerCase().includes("expense_nature");
}

export async function createCategoryAction(input: {
  spaceId: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  expenseNature?: ExpenseNature;
}): Promise<ActionResult<{ categoryId: string }>> {
  const parsed = createCategorySchema.safeParse({
    ...input,
    expenseNature: input.expenseNature ?? "need",
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Kategori tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const basePayload = {
    space_id: parsed.data.spaceId,
    name: parsed.data.name,
    type: parsed.data.type,
    icon: parsed.data.icon,
    color: parsed.data.color,
  };

  let res = await supabase
    .from("categories")
    .insert({
      ...basePayload,
      expense_nature:
        parsed.data.type === "expense" ? parsed.data.expenseNature : "need",
    })
    .select("id")
    .single();

  if (res.error && isMissingExpenseNatureError(res.error)) {
    res = await supabase
      .from("categories")
      .insert(basePayload)
      .select("id")
      .single();
  }

  if (res.error || !res.data) {
    return { ok: false, error: res.error?.message ?? "Gagal membuat kategori" };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { categoryId: res.data.id } };
}

export async function updateCategoryAction(input: {
  id: string;
  spaceId: string;
  name: string;
  icon: string;
  color: string;
  expenseNature?: ExpenseNature;
}): Promise<ActionResult> {
  const parsed = updateCategorySchema.safeParse({
    ...input,
    expenseNature: input.expenseNature ?? "need",
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const basePayload = {
    name: parsed.data.name,
    icon: parsed.data.icon,
    color: parsed.data.color,
  };

  let res = await supabase
    .from("categories")
    .update({
      ...basePayload,
      expense_nature: parsed.data.expenseNature,
    })
    .eq("id", parsed.data.id)
    .eq("space_id", parsed.data.spaceId);

  if (res.error && isMissingExpenseNatureError(res.error)) {
    res = await supabase
      .from("categories")
      .update(basePayload)
      .eq("id", parsed.data.id)
      .eq("space_id", parsed.data.spaceId);
  }

  if (res.error) {
    return { ok: false, error: res.error.message || "Gagal mengubah kategori" };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function deactivateCategoryAction(input: {
  id: string;
  spaceId: string;
}): Promise<ActionResult> {
  if (!input.id || !input.spaceId) {
    return { ok: false, error: "ID kategori tidak valid" };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("categories")
    .update({ is_active: false })
    .eq("id", input.id)
    .eq("space_id", input.spaceId);

  if (error) {
    return { ok: false, error: error.message || "Gagal menonaktifkan kategori" };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
