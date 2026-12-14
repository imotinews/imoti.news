"use client";

import { useActionState } from "react";
import { subscribeToNewsletter, type SubscribeState } from "@/lib/actions/newsletter";
import Container from "@/components/layout/Container";

const initialState: SubscribeState = { status: "idle" };

export default function NewsletterBlock() {
  const [state, formAction, pending] = useActionState(subscribeToNewsletter, initialState);

  return (
    <section id="newsletter" className="bg-ink-bar py-9 text-white">
      <Container>
        <div className="grid items-center gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h2 className="font-serif text-[26px] font-bold leading-tight sm:text-[30px]">
              Най-важното от седмицата, всеки петък
            </h2>
            <p className="mt-1.5 text-white/75">Кратък бюлетин по имейл, без шум.</p>
          </div>

          {state.status === "success" || state.status === "already" ? (
            <p className="text-lg font-semibold">{state.message}</p>
          ) : (
            <div>
              <form action={formAction} className="flex flex-col gap-2.5 sm:flex-row">
                <label htmlFor="newsletter-block-email" className="sr-only">
                  Имейл адрес
                </label>
                <input
                  id="newsletter-block-email"
                  name="email"
                  type="email"
                  required
                  placeholder="Вашият имейл"
                  className="min-w-0 flex-1 rounded-[3px] bg-white px-4 py-3.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-primary"
                />
                <button
                  type="submit"
                  disabled={pending}
                  className="shrink-0 rounded-[3px] bg-primary px-6 py-3.5 text-base font-bold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {pending ? "..." : "Абонирай се"}
                </button>
              </form>
              {state.status === "error" && <p className="mt-2 text-sm text-red-300">{state.message}</p>}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
