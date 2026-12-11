import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Copy, Download, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { getPostCreative, savePostCreative } from "@/lib/creative.functions";
import { getPost, updatePost, type PostSnapshot } from "@/lib/post.functions";
import { CREATIVE_FORMATS, CreativeDraftSchema, type CreativeDraft } from "@/lib/post-creative";
import { downloadCreativeBlob, paintCreative, renderCreativeBlobs } from "@/lib/creative-canvas";
import { contentPlaceholders, contentReviewItems } from "@/lib/content-quality";
import { postCopyText } from "@/lib/post-editor";
import { copyText } from "@/lib/clipboard";

type SeriesPost = { id: string; role: string; title: string };
type CreativeBrand = { name: string; colors: string[]; logoUrl?: string };

export function FivePostPreview({ posts, brand }: { posts: SeriesPost[]; brand: CreativeBrand }) {
  const [index, setIndex] = useState(0);
  const [slideLocked, setSlideLocked] = useState(false);
  const item = posts[index] ?? posts[0];
  if (!item) return null;

  return (
    <section className="mp-series" aria-label="Az ötposztos sorozat előnézete">
      <header className="mp-series-header">
        <div>
          <h2>A sorozat előnézete</h2>
          <p>Lapozz a posztok között, és nézd át a szöveget és a képet.</p>
        </div>
        <nav className="mp-series-nav" aria-label="Lapozás a sorozatban">
          <Button type="button" variant="outline" size="icon" aria-label="Előző poszt"
            disabled={slideLocked || index === 0} onClick={() => setIndex(index - 1)}><ArrowLeft /></Button>
          <span aria-live="polite">{index + 1} / {posts.length}</span>
          <Button type="button" variant="outline" size="icon" aria-label="Következő poszt"
            disabled={slideLocked || index >= posts.length - 1} onClick={() => setIndex(index + 1)}><ArrowRight /></Button>
        </nav>
      </header>
      <SeriesSlide key={item.id} item={item} brand={brand} setSlideLocked={setSlideLocked} />
    </section>
  );
}

function SeriesSlide({ item, brand, setSlideLocked }: {
  item: SeriesPost;
  brand: CreativeBrand;
  setSlideLocked: (value: boolean) => void;
}) {
  const loadPost = useServerFn(getPost);
  const loadGraphic = useServerFn(getPostCreative);
  const saveText = useServerFn(updatePost);
  const saveGraphic = useServerFn(savePostCreative);
  const [snapshot, setSnapshot] = useState<PostSnapshot | null>(null);
  const [draft, setDraft] = useState<CreativeDraft | null>(null);
  const [editing, setEditing] = useState<"text" | "image" | null>(null);
  const [text, setText] = useState("");
  const [graphic, setGraphic] = useState<CreativeDraft | null>(null);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const postId = item.id;
  const variant = snapshot?.variants.find((entry) => entry.platform === snapshot.post.platforms?.[0])
    ?? snapshot?.variants[0];
  const fullText = variant ? postCopyText(variant) : "";
  const currentGraphic = editing === "image" ? graphic : draft;
  const slide = currentGraphic?.slides[0];
  const name = brand.name;
  const colors = brand.colors;
  const logoUrl = brand.logoUrl;

  useEffect(() => {
    setSlideLocked(Boolean(editing) || busy);
    return () => setSlideLocked(false);
  }, [busy, editing, setSlideLocked]);

  useEffect(() => {
    let active = true;
    Promise.all([loadPost({ data: { postId } }), loadGraphic({ data: { postId } })])
      .then(([post, image]) => {
        if (!active) return;
        setSnapshot(post);
        setDraft(image);
      })
      .catch(() => {
        if (active) setError("A posztot nem sikerült betölteni.");
      });
    return () => { active = false; };
  }, [postId, refresh, loadPost, loadGraphic]);

  useEffect(() => {
    if (!currentGraphic || !slide || !canvas.current) return;
    let active = true;
    setPreviewError(false);
    // Render offscreen so a slow photo cannot repaint a newer edit.
    const buffer = document.createElement("canvas");
    void paintCreative(buffer, currentGraphic, slide, { name, colors, logoUrl }, 0)
      .then(() => {
        const target = canvas.current;
        if (!active || !target) return;
        target.width = buffer.width;
        target.height = buffer.height;
        target.getContext("2d")?.drawImage(buffer, 0, 0);
      })
      .catch(() => { if (active) setPreviewError(true); });
    return () => { active = false; };
  }, [currentGraphic, slide, name, colors, logoUrl]);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await task(); }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : "A művelet nem sikerült.");
    } finally { setBusy(false); }
  }

  async function commit() {
    if (!snapshot) return;
    if (editing === "text" && variant) {
      const current = text.trim();
      const saved = await saveText({
        data: {
          postId,
          expectedPostUpdatedAt: snapshot.post.updatedAt,
          fields: {},
          variants: [{
            ...variant,
            content: current,
            cta: "",
            hashtags: [],
            status: contentPlaceholders(current).length ? "draft" : "prepared",
          }],
        },
      });
      if (!saved) throw new Error("A mentés nem sikerült.");
      setSnapshot(saved);
    } else if (editing === "image" && graphic) {
      const result = CreativeDraftSchema.safeParse(graphic);
      if (!result.success) throw new Error("Adj meg egy rövid címet a grafikához.");
      const saved = await saveGraphic({
        data: {
          postId,
          draft: result.data,
          graphicsOnly: true,
          expectedPostUpdatedAt: snapshot.post.updatedAt,
        },
      });
      setDraft(saved.draft);
      setSnapshot((previous) => previous && ({
        ...previous,
        post: { ...previous.post, updatedAt: saved.updatedAt },
      }));
    }
    setEditing(null);
    toast.success("Módosítás mentve.");
  }

  if (!snapshot) return error ? (
    <div role="alert">{error} <Button type="button" variant="outline" onClick={() => {
      setError("");
      setRefresh((value) => value + 1);
    }}>Újrapróbálom</Button></div>
  ) : <p role="status">A poszt betöltése…</p>;

  const locked = snapshot.post.status === "published" || variant?.status === "published";
  const imageText = draft?.slides.flatMap(({ headline, body, cta }) => [headline, body, cta]) ?? [];
  const warnings = contentReviewItems(variant?.verificationWarnings ?? [], [fullText, ...imageText]);
  const captionMissing = contentPlaceholders(fullText).length > 0;
  const imageMissing = contentPlaceholders(...imageText).length > 0;
  const format = currentGraphic && CREATIVE_FORMATS[currentGraphic.format];

  return (
    <article className="mp-series-slide">
      <div className="mp-series-art">
        {slide && format && (
          <canvas ref={canvas} role="img" aria-label={[slide.headline, slide.body, slide.cta].filter(Boolean).join(" · ")}
            hidden={previewError} style={{ aspectRatio: `${format.width} / ${format.height}` }} />
        )}
        {(!slide || previewError) && <p>{previewError ? "A kép előnézete nem tölthető be." : "Ehhez a poszthoz nincs grafika."}</p>}
      </div>
      <div className="mp-series-copy">
        <p className="mp-series-role">{variant?.platform === "instagram" ? "Instagram" : "Facebook"}</p>
        <h3>{item.role}</h3>
        {editing === "text" ? (
          <label className="grid gap-2">Posztszöveg
            <Textarea value={text} onChange={(event) => setText(event.target.value)} rows={7}
              maxLength={6000} disabled={busy} />
          </label>
        ) : editing === "image" && graphic ? (
          <div className="grid gap-2">
            {(["headline", "body", "cta"] as const).map((field) => (
              <label className="grid gap-1" key={field}>
                {{ headline: "Cím", body: "Rövid szöveg", cta: "Felhívás" }[field]}
                <Textarea rows={2} maxLength={{ headline: 100, body: 260, cta: 70 }[field]}
                  value={graphic.slides[0][field]} disabled={busy}
                  onChange={(event) => {
                    const value = event.target.value;
                    setGraphic({ ...graphic, slides: [{ ...graphic.slides[0], [field]: value }, ...graphic.slides.slice(1)] });
                  }} />
              </label>
            ))}
          </div>
        ) : (
          <p className="mp-series-caption">{fullText || "Ehhez a csatornához nincs szöveg."}</p>
        )}
        {warnings.length > 0 ? (
          <details className="mp-series-warning">
            <summary>Ellenőrizd a poszt adatait</summary>
            <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
          </details>
        ) : null}
        {(captionMissing || imageMissing) && <p className="mp-series-warning">Másolás vagy letöltés előtt töltsd ki a szögletes zárójelben jelzett hiányzó adatokat.</p>}
        {error && <p role="alert" className="mp-series-warning">{error}</p>}
        <div className="mp-series-actions">
          {editing ? <>
            <Button type="button" disabled={busy || (editing === "text" && !text.trim())}
              onClick={() => void run(commit)}>Mentés</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(null)}>Mégse</Button>
          </> : <>
            <Button type="button" disabled={busy || !fullText || captionMissing}
              onClick={() => void run(async () => { await copyText(fullText); toast.success("Szöveg másolva."); })}><Copy /> Szöveg másolása</Button>
            <Button type="button" variant="outline" disabled={busy || !draft || imageMissing}
              onClick={() => void run(async () => {
                if (!draft) return;
                const blobs = await renderCreativeBlobs(draft, brand);
                blobs.forEach((blob, index) => downloadCreativeBlob(blob, `marketingpilot-${postId}-${index + 1}.jpg`));
              })}><Download /> Kép letöltése</Button>
            <Button type="button" variant="ghost" disabled={busy || locked || !variant}
              onClick={() => { setText(fullText); setEditing("text"); }}><Pencil /> Szöveg szerkesztése</Button>
            <Button type="button" variant="ghost" disabled={busy || locked || !draft}
              onClick={() => { setGraphic(draft); setEditing("image"); }}><Pencil /> Grafika szerkesztése</Button>
          </>}
        </div>
        {!editing && <Link className="mp-series-post-link" to="/app/posts/$id" params={{ id: postId }}>Poszt megnyitása <ArrowRight size={16} /></Link>}
      </div>
    </article>
  );
}
