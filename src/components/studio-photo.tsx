import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { suggestPhotoIdea } from "@/lib/post.functions";
import { Button } from "./ui/button";

export function StudioPhoto({
  disabled,
  onIdea,
  onChange,
  onPending,
}: {
  onPending: (value: boolean) => void;
  disabled: boolean;
  onIdea: (idea: string) => void;
  onChange: (canvas: HTMLCanvasElement | null) => void;
}) {
  const suggest = useServerFn(suggestPhotoIdea);
  const [photo, setPhoto] = useState<HTMLImageElement>();
  const [title, setTitle] = useState("");
  const [ratio, setRatio] = useState(1);
  const [offset, setOffset] = useState(50);
  const [top, setTop] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!photo || !el) {
      onChange(null);
      return;
    }
    el.width = 1080;
    el.height = 1080 * ratio;
    const ctx = el.getContext("2d")!;
    const scale = Math.max(el.width / photo.width, el.height / photo.height);
    const w = photo.width * scale,
      h = photo.height * scale;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, el.width, el.height);
    ctx.drawImage(photo, ((el.width - w) * offset) / 100, ((el.height - h) * offset) / 100, w, h);
    if (title.trim()) {
      const y = top ? 0 : el.height - 280;
      const shade = ctx.createLinearGradient(0, y, 0, y + 280);
      shade.addColorStop(top ? 0 : 1, "#130d22ed");
      shade.addColorStop(top ? 1 : 0, "#130d2200");
      ctx.fillStyle = shade;
      ctx.fillRect(0, y, 1080, 280);
      ctx.fillStyle = "white";
      ctx.font = "bold 66px Arial";
      ctx.fillText(title.trim(), 54, y + (top ? 116 : 210), 972);
    }
    onChange(el);
  }, [photo, title, ratio, offset, top, onChange]);
  return (
    <fieldset disabled={disabled || pending} className="space-y-3 rounded-2xl border p-3">
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-purple-50 px-4 font-medium text-purple-950 focus-within:ring-2">
        {photo ? "Fotó cseréje" : "+ Saját fotó"}
        <input
          type="file"
          className="sr-only"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setPending(true);
            onPending(true);
            setError("");
            setResult("");
            const url = URL.createObjectURL(file);
            try {
              const img = new Image();
              img.src = url;
              await img.decode();
              setPhoto(img);
              setOffset(50);
            } catch {
              setError("A kép nem nyitható meg. Válassz másik fotót.");
            } finally {
              URL.revokeObjectURL(url);
              setPending(false);
              onPending(false);
            }
          }}
        />
      </label>
      {photo && (
        <>
          <canvas
            ref={canvas}
            aria-label="A szerkesztett fotó"
            className="mx-auto w-full max-w-xs rounded-xl"
          />
          <div className="flex flex-wrap gap-2">
            {[1, 1.25].map((r) => (
              <Button
                type="button"
                key={r}
                variant={ratio === r ? "default" : "outline"}
                aria-pressed={ratio === r}
                onClick={() => {
                  setRatio(r);
                  setResult("");
                }}
              >
                {r === 1 ? "Négyzet" : "Álló"}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setPhoto(undefined);
                setResult("");
                setTitle("");
                setError("");
              }}
            >
              Eltávolítás
            </Button>
          </div>
          <label className="block">
            Kivágás helye
            <input
              className="block h-11 w-full"
              type="range"
              value={offset}
              onChange={(e) => {
                setOffset(+e.target.value);
                setResult("");
              }}
            />
          </label>
          <input
            className="min-h-11 w-full rounded-lg border px-3"
            aria-label="Képfelirat"
            placeholder="Rövid felirat a képre"
            maxLength={32}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setResult("");
            }}
          />
          {title && (
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={top} onChange={(e) => setTop(e.target.checked)} />
              Felirat felül
            </label>
          )}
          <p className="text-sm">
            Az ötletkéréshez a kicsinyített fotót elküldjük az AI-szolgáltatónak. Saját ötlettel is
            folytathatod.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const el = canvas.current;
              if (!el) return;
              setPending(true);
              onPending(true);
              setError("");
              setResult("");
              try {
                const thumb = document.createElement("canvas");
                thumb.width = 512;
                thumb.height = 512 * ratio;
                thumb.getContext("2d")!.drawImage(el, 0, 0, thumb.width, thumb.height);
                setResult(
                  (await suggest({ data: { photo: thumb.toDataURL("image/jpeg", 0.76) } })).idea,
                );
              } catch {
                setError(
                  "A fotó elemzése nem sikerült. Írd le, mi látható rajta, vagy próbáld újra.",
                );
              } finally {
                setPending(false);
                onPending(false);
              }
            }}
          >
            {pending ? "Dolgozom…" : "Ötlet a fotóból"}
          </Button>
          {result && (
            <div role="status" className="space-y-2 rounded-xl bg-purple-50 p-3">
              <strong>Ellenőrizd a javaslatot</strong>
              <p>{result}</p>
              <Button
                type="button"
                onClick={() => {
                  onIdea(result);
                  setResult("");
                }}
              >
                Hozzáadás az ötlethez
              </Button>
            </div>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
