"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const session = await auth();
  if (!session) {
    throw new Error("Не сте влезли в системата.");
  }
}

export async function toggleSchedule(id: string) {
  await requireAdmin();
  const schedule = await prisma.publicationSchedule.findUniqueOrThrow({ where: { id } });
  await prisma.publicationSchedule.update({ where: { id }, data: { active: !schedule.active } });
  revalidatePath("/admin/kalendar");
}
