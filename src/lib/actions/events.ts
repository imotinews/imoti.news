"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const session = await auth();
  if (!session) {
    throw new Error("Не сте влезли в системата.");
  }
}

const text = (formData: FormData, name: string) => String(formData.get(name) ?? "").trim() || null;

function date(formData: FormData, name: string): Date | null {
  const value = text(formData, name);
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Невалидна дата.");
  return new Date(value);
}

async function readEventFields(formData: FormData) {
  const title = text(formData, "title");
  const startsOn = date(formData, "startsOn");
  const endsOn = date(formData, "endsOn");
  if (!title) throw new Error("Името на събитието е задължително.");
  if (!startsOn) throw new Error("Началната дата е задължителна.");
  if (endsOn && endsOn < startsOn) throw new Error("Крайната дата е преди началната.");

  // The story about how it went: its address (…/statia/<slug>) or just the slug.
  const coverage = text(formData, "coverage");
  let coverageArticleId: string | null = null;
  if (coverage) {
    const slug = coverage.replace(/\/+$/, "").split("/").pop() ?? "";
    const article = await prisma.article.findFirst({ where: { OR: [{ slug }, { id: slug }] }, select: { id: true } });
    if (!article) throw new Error("Няма новина с този адрес.");
    coverageArticleId = article.id;
  }

  return {
    title,
    startsOn,
    endsOn,
    time: text(formData, "time"),
    city: text(formData, "city"),
    venue: text(formData, "venue"),
    organizer: text(formData, "organizer"),
    description: text(formData, "description"),
    url: text(formData, "url"),
    registrationUrl: text(formData, "registrationUrl"),
    published: formData.get("published") === "on",
    promoted: formData.get("promoted") === "on",
    coverageArticleId,
  };
}

function refresh() {
  revalidatePath("/admin/sabitiya");
  revalidatePath("/sabitiya");
  revalidatePath("/", "layout");
}

export async function createEvent(formData: FormData) {
  await requireAdmin();
  await prisma.event.create({ data: await readEventFields(formData) });
  refresh();
  redirect("/admin/sabitiya");
}

export async function updateEvent(id: string, formData: FormData) {
  await requireAdmin();
  await prisma.event.update({ where: { id }, data: await readEventFields(formData) });
  refresh();
  redirect("/admin/sabitiya");
}

export async function deleteEvent(id: string) {
  await requireAdmin();
  await prisma.event.delete({ where: { id } });
  refresh();
}

export async function toggleEventPublished(id: string) {
  await requireAdmin();
  const event = await prisma.event.findUniqueOrThrow({ where: { id }, select: { published: true } });
  await prisma.event.update({ where: { id }, data: { published: !event.published } });
  refresh();
}
