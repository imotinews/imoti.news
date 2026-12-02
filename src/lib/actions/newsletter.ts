"use server";

import { prisma } from "@/lib/prisma";

export type SubscribeState = {
  status: "idle" | "success" | "already" | "error";
  message?: string;
};

export async function subscribeToNewsletter(
  _prevState: SubscribeState,
  formData: FormData
): Promise<SubscribeState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  if (!email || !email.includes("@")) {
    return { status: "error", message: "Моля, въведи валиден имейл адрес." };
  }

  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });

  if (existing?.confirmed) {
    return { status: "already", message: "Този имейл вече е абониран." };
  }

  // Sending is not set up yet (owner's decision, 2026-12-02): the address is
  // only stored, unconfirmed. The confirmation email (confirmationEmail in
  // lib/newsletter) goes out to the stored addresses once the newsletter starts.
  await prisma.newsletterSubscriber.upsert({
    where: { email },
    create: { email },
    update: {},
  });

  return {
    status: "success",
    message: "Благодарим, че се записахте! Ще получите писмо за потвърждение, когато бюлетинът стартира.",
  };
}

export async function confirmSubscription(token: string): Promise<boolean> {
  const subscriber = await prisma.newsletterSubscriber.findUnique({ where: { token } });
  if (!subscriber) return false;

  await prisma.newsletterSubscriber.update({
    where: { token },
    data: { confirmed: true },
  });

  return true;
}

export async function unsubscribe(token: string): Promise<boolean> {
  const subscriber = await prisma.newsletterSubscriber.findUnique({ where: { token } });
  if (!subscriber) return false;

  await prisma.newsletterSubscriber.delete({ where: { token } });
  return true;
}
