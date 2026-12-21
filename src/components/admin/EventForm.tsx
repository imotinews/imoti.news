export type EventFormValues = {
  title: string;
  startsOn: Date;
  endsOn: Date | null;
  time: string | null;
  city: string | null;
  venue: string | null;
  organizer: string | null;
  description: string | null;
  url: string | null;
  registrationUrl: string | null;
  published: boolean;
  promoted: boolean;
  coverage: string | null;
};

const INPUT =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none";

const dateValue = (date: Date | null | undefined) => (date ? new Date(date).toISOString().slice(0, 10) : "");

function Field({
  name,
  label,
  hint,
  defaultValue,
  type = "text",
  required = false,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | null;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium text-foreground">
        {label}
        {required && " *"}
      </label>
      <input id={name} name={name} type={type} required={required} defaultValue={defaultValue ?? ""} className={INPUT} />
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function EventForm({
  action,
  defaultValues,
}: {
  action: (formData: FormData) => void;
  defaultValues?: Partial<EventFormValues>;
}) {
  return (
    <form action={action} className="flex max-w-2xl flex-col gap-4">
      <Field name="title" label="Име на събитието" required defaultValue={defaultValues?.title} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Field name="startsOn" label="Начало" type="date" required defaultValue={dateValue(defaultValues?.startsOn)} />
        <Field
          name="endsOn"
          label="Край"
          type="date"
          hint="Празно, ако е еднодневно."
          defaultValue={dateValue(defaultValues?.endsOn)}
        />
        <Field name="time" label="Час" hint="Напр. 10:00 – 17:00" defaultValue={defaultValues?.time} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="city" label="Град" defaultValue={defaultValues?.city} />
        <Field name="venue" label="Място" hint="Зала, хотел, адрес; „онлайн“" defaultValue={defaultValues?.venue} />
      </div>

      <Field name="organizer" label="Организатор" defaultValue={defaultValues?.organizer} />

      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-medium text-foreground">
          Какво е
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={defaultValues?.description ?? ""}
          className={INPUT}
        />
        <p className="mt-1 text-xs text-muted-foreground">2–3 изречения, само факти, без рекламен език.</p>
      </div>

      <Field name="url" label="Официален сайт" type="url" defaultValue={defaultValues?.url} />
      <Field name="registrationUrl" label="Регистрация" type="url" defaultValue={defaultValues?.registrationUrl} />
      <Field
        name="coverage"
        label="Новина как е минало"
        hint="Адресът на новината в imoti.news (след събитието)."
        defaultValue={defaultValues?.coverage}
      />

      <label className="flex items-center gap-2 text-sm text-foreground">
        <input type="checkbox" name="published" defaultChecked={defaultValues?.published ?? false} />
        Показва се на сайта
      </label>
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input type="checkbox" name="promoted" defaultChecked={defaultValues?.promoted ?? false} />
        Препоръчано (платено): излиза първо, с надпис „Реклама“
      </label>

      <button
        type="submit"
        className="self-start rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Запази
      </button>
    </form>
  );
}
