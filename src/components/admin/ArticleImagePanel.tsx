"use client";

import { useActionState } from "react";
import {
  setArticleImageFromUpload,
  setArticleImageFromUrl,
  generateArticleImage,
  removeArticleImage,
  setArticleImageFromStock,
  updateArticleImageCredit,
  updateArticleImageStat,
  type ImageActionState,
} from "@/lib/actions/articles";
import BlobUploadInput from "@/components/admin/BlobUploadInput";

const initialState: ImageActionState = { status: "idle" };

export default function ArticleImagePanel({
  articleId,
  imageUrl,
  stockPhotos = [],
  credit = { name: null, url: null, source: null },
  takenFrom = { url: null, at: null },
  stat = { value: null, label: null, source: null },
}: {
  articleId: string;
  imageUrl: string | null;
  stockPhotos?: { id: string; imageUrl: string }[];
  credit?: { name: string | null; url: string | null; source: string | null };
  takenFrom?: { url: string | null; at: Date | null };
  stat?: { value: string | null; label: string | null; source: string | null };
}) {
  const creditInput =
    "mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none";
  const urlAction = setArticleImageFromUrl.bind(null, articleId);
  const generateAction = generateArticleImage.bind(null, articleId);

  const [urlState, urlFormAction, urlPending] = useActionState(urlAction, initialState);
  const [genState, genFormAction, genPending] = useActionState(generateAction, initialState);

  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <h2 className="text-sm font-semibold text-foreground">Изображение</h2>

      {imageUrl && (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" className="aspect-[4/3] w-full rounded-md object-cover" />
          <form action={async () => { await removeArticleImage(articleId); }} className="mt-2">
            <button type="submit" className="text-xs text-red-600 hover:underline">
              Премахни снимката
            </button>
          </form>

          {/* Credit under the photo on the site, e.g. for Wikimedia Commons:
              "Снимка: Иван Петров, CC BY-SA 4.0, Wikimedia Commons". */}
          <form
            key={`${credit.name}|${credit.url}|${credit.source}`}
            action={async (formData) => { await updateArticleImageCredit(articleId, formData); }}
            className="mt-3 space-y-2 border-t border-border pt-3"
          >
            <p className="text-xs font-medium text-foreground">Автор на снимката (излиза под нея)</p>
            <input name="creditName" defaultValue={credit.name ?? ""} placeholder="Автор, напр. Иван Петров" className={creditInput} />
            <input name="creditUrl" type="url" defaultValue={credit.url ?? ""} placeholder="Линк към снимката (страницата ѝ в Wikimedia)" className={creditInput} />
            <input name="creditSource" defaultValue={credit.source ?? ""} placeholder="Лиценз и източник, напр. CC BY-SA 4.0, Wikimedia Commons" className={creditInput} />
            <p className="text-[11px] leading-snug text-muted-foreground">
              За Unsplash остави последното празно. Без автор под снимката не излиза нищо.
            </p>
            {takenFrom.url && (
              <p className="break-all text-[11px] leading-snug text-muted-foreground">
                Взета от:{" "}
                <a href={takenFrom.url} target="_blank" rel="noopener noreferrer" className="underline">
                  {takenFrom.url}
                </a>
                {takenFrom.at && `, ${takenFrom.at.toLocaleDateString("bg-BG")}`} (вижда се само тук)
              </p>
            )}
            <button type="submit" className="w-full rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted">
              Запази автора
            </button>
          </form>

          {/* A figure from the story over the picture, e.g. "+15,5%". */}
          <form
            key={`${stat.value}|${stat.label}|${stat.source}`}
            action={async (formData) => { await updateArticleImageStat(articleId, formData); }}
            className="mt-3 space-y-2 border-t border-border pt-3"
          >
            <p className="text-xs font-medium text-foreground">Число върху снимката (по желание)</p>
            <input name="statValue" defaultValue={stat.value ?? ""} placeholder="Число, напр. +15,5% или 1518 €/м²" className={creditInput} />
            <input name="statLabel" defaultValue={stat.label ?? ""} placeholder="Какво е, напр. цени на жилищата за година" className={creditInput} />
            <input name="statSource" defaultValue={stat.source ?? ""} placeholder="Източник, напр. Евростат" className={creditInput} />
            <p className="text-[11px] leading-snug text-muted-foreground">
              Само число, което го има в текста на новината. Празно = снимката е без число.
            </p>
            <button type="submit" className="w-full rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted">
              Запази числото
            </button>
          </form>
        </div>
      )}

      <div className="mt-4 space-y-4 border-t border-border pt-4">
        <div>
          <label className="block text-xs font-medium text-foreground">Качи от компютъра</label>
          <div className="mt-1.5">
            <BlobUploadInput
              onUploaded={async (urls) => {
                await setArticleImageFromUpload(articleId, urls[0]);
              }}
              className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-muted file:px-2 file:py-1 file:text-xs"
            />
          </div>
        </div>

        <form action={urlFormAction}>
          <label htmlFor="sourceUrl" className="block text-xs font-medium text-foreground">
            Извлечи от URL
          </label>
          <input
            id="sourceUrl"
            name="sourceUrl"
            type="url"
            placeholder="https://..."
            className="mt-1.5 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={urlPending}
            className="mt-2 w-full rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-60"
          >
            {urlPending ? "Извлича се..." : "Извлечи"}
          </button>
          {urlState.status === "error" && (
            <p className="mt-1 text-xs text-red-600">{urlState.message}</p>
          )}
        </form>

        <form action={genFormAction}>
          <button
            type="submit"
            disabled={genPending}
            className="w-full rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {genPending ? "Генерира се... (може да отнеме време)" : "Генерирай с AI"}
          </button>
          {genState.status === "error" && (
            <p className="mt-1 text-xs text-red-600">{genState.message}</p>
          )}
        </form>

        {stockPhotos.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-foreground">Избери от Stock</label>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {stockPhotos.map((photo) => (
                <form key={photo.id} action={async () => { await setArticleImageFromStock(articleId, photo.imageUrl); }}>
                  <button type="submit" className="block w-full overflow-hidden rounded-md border border-border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.imageUrl} alt="" className="aspect-square w-full object-cover" />
                  </button>
                </form>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
