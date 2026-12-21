import { createEvent } from "@/lib/actions/events";
import EventForm from "@/components/admin/EventForm";

export default function NewEventPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Ново събитие</h1>
      <div className="mt-6">
        <EventForm action={createEvent} />
      </div>
    </div>
  );
}
