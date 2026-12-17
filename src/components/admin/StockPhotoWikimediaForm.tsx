"use client";

import { useActionState } from "react";
import { addStockPhotoFromLink, type LinkAddState } from "@/lib/actions/stock-photos";
import { CITIES } from "@/lib/cities";

const initialState: LinkAddState = { status: "idle" };
const field =
  "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none";

export default function StockPhotoWikimediaForm({ categories }: { categories: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(addStockPhotoFromLink, initialState);

  return (
    <form action={formAction} className="rounded-lg border border-border bg-background p-4">
      <h2 className="text-sm font-semibold text-foreground">Добави снимка от линк</h2>
      <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
        Wikimedia Commons / Wikipedia: авторът и лицензът се попълват сами (само CC BY, CC BY-SA, CC0 и
        обществено достояние). Друг сайт (на приятел, строителна фирма): под снимката пише името на сайта с
        линк към него. И в двата случая се пази откъде и кога е взета.
      </p>
      <div className="mt-3 grid gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <input name="link" type="url" required placeholder="Линк към снимката или към страницата с нея" className={field} />
        <select name="categoryId" defaultValue="" className={field}>
          <option value="">— без раздел —</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input name="city" list="stock-cities" placeholder="Град (ако е снимка на град)" className={field} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Добавя се..." : "Добави"}
        </button>
      </div>
      <datalist id="stock-cities">
        {CITIES.map((city) => (
          <option key={city} value={city} />
        ))}
      </datalist>
      <p className="mt-2 text-xs text-muted-foreground">
        Снимка с град отива само на новини, в чието заглавие е този град. Без град отива по раздела.
      </p>
      {state.status !== "idle" && (
        <p className={`mt-2 text-sm ${state.status === "error" ? "text-red-600" : "text-up"}`}>{state.message}</p>
      )}
    </form>
  );
}
