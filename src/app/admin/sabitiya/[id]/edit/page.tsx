import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { updateEvent } from "@/lib/actions/events";
import EventForm from "@/components/admin/EventForm";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await prisma.event.findUnique({
    where: { id },
    include: { coverageArticle: { select: { slug: true } } },
  });
  if (!event) notFound();

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Редакция на събитие</h1>
      <div className="mt-6">
        <EventForm
          action={updateEvent.bind(null, event.id)}
          defaultValues={{ ...event, coverage: event.coverageArticle?.slug ?? null }}
        />
      </div>
    </div>
  );
}
