import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, CalendarDays, Check, Clipboard, FileText, Layers, Pencil, Plus, Store } from "lucide-react";
import { toast } from "sonner";
import { EasyPost } from "@/components/easy-post";
import { useUiMode } from "@/components/ui-mode";
import { getWorkspace } from "@/lib/workspace.functions";
import { getPosts } from "@/lib/post.functions";
import { getPlanner } from "@/lib/campaign.functions";
import { activeBrandRecords, weeklyPlanItems } from "@/lib/dashboard";
import { contentPlaceholders, contentReviewItems } from "@/lib/content-quality";
import { copyText } from "@/lib/clipboard";
import { postCopyText } from "@/lib/post-editor";
import { mainChannel } from "@/lib/main-channel";

export const Route = createFileRoute("/app/")({
  loader: async () => {
    const [workspace, posts, planItems] = await Promise.all([
      getWorkspace(), getPosts(), getPlanner({ data: {} }),
    ]);
    return { workspace, posts, planItems, loadedAt: new Date().toISOString() };
  },
  component: StudioHome,
});

const tabs = [
  { id: "working", title: "Teendő" },
  { id: "ready", title: "Másolható" },
  { id: "published", title: "Közzétett" },
] as const;
type Bucket = (typeof tabs)[number]["id"];
type Post = Awaited<ReturnType<typeof getPosts>>[number];

function describePost(post: Post, preferred: string) {
  const variants = post.variants.filter((variant) => variant.content.trim());
  const variant = variants.find((entry) => entry.platform === preferred) ?? variants[0];
  const text = variant ? postCopyText(variant) : "";
  const missing = contentPlaceholders(text).length > 0;
  const published = post.status === "published" || Boolean(variant?.status === "published");
  const review = contentReviewItems(variant?.verificationWarnings ?? [], [text]).length > 0;
  const ready = !missing && !review && variant?.status === "prepared" && post.status !== "failed";
  const bucket: Bucket = published ? "published" : ready ? "ready" : "working";
  const label = published ? "Közzétett" : missing ? "Adat hiányzik" :
    post.status === "failed" ? "Sikertelen" : review ? "Ellenőrizd" : post.status === "scheduled" ? "Ütemezve" :
    ready ? "Másolható" : "Piszkozat";
  return { post, variant, label, bucket, text };
}

const dayFormat = new Intl.DateTimeFormat("hu-HU", {
  weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
});

function StudioHome() {
  const { workspace, posts, planItems, loadedAt } = Route.useLoaderData();
  const { mode } = useUiMode();
  const brand = workspace.activeBrand;
  const [chosenFilter, setFilter] = useState<Bucket | null>(null);
  if (!brand) return <EasyPost workspace={workspace} />;
  const brandPosts = activeBrandRecords(posts, workspace.workspace.id, brand.id);
  const items = brandPosts.map((post) => describePost(post, mainChannel(brand.profile)))
    .filter((entry) => entry.variant)
    .sort((a, b) => Date.parse(b.post.updatedAt) - Date.parse(a.post.updatedAt));
  const next = weeklyPlanItems(
    activeBrandRecords(planItems, workspace.workspace.id, brand.id),
    new Date(loadedAt),
  ).filter((item) => item.postStatus !== "published" && item.status !== "published").slice(0, 3);
  const filter = chosenFilter ?? tabs.find((tab) => items.some((item) => item.bucket === tab.id))?.id ?? "working";
  const selected = items.filter((entry) => entry.bucket === filter);

  return (
    <div className="studio-home">
      <section className="studio-welcome" aria-labelledby="studio-title">
        <div>
          <Link className="studio-brand-link" to="/app/brand"><Store size={16} /> {brand.name}</Link>
          <h1 id="studio-title">Posztstúdió</h1>
          <p>Írj egy új posztot, vagy folytasd ott, ahol abbahagytad.</p>
        </div>
        <div className="studio-welcome-actions">
          <a className="studio-create" href="#studio-create"><Plus size={19} /> Új poszt <ArrowDown size={16} /></a>
          <Link className="studio-week-link" to="/app/weekly"><CalendarDays size={18} /> Heti terv <ArrowRight size={16} /></Link>
          {mode === "detailed" && (
            <a className="studio-week-link" href="#studio-series" onClick={() => {
              const panel = document.getElementById("studio-series")?.closest("details");
              if (panel) panel.open = true;
              requestAnimationFrame(() => document.getElementById("five-post-topic")?.focus());
            }}><Layers size={18} /> Ötposztos sorozat</a>
          )}
        </div>
      </section>

      <div id="studio-create" className="studio-workbench" tabIndex={-1}>
        <EasyPost key={brand.id} workspace={workspace} embeddedHome />
      </div>

      <div className="studio-overview">
        <section className="studio-queue" aria-labelledby="studio-queue-title">
          <header className="studio-section-heading">
            <h2 id="studio-queue-title">Posztjaid</h2>
            <Link to="/app/posts">Összes poszt <ArrowRight size={16} /></Link>
          </header>
          <div className="studio-filters" role="group" aria-label="Posztok állapota">
            {tabs.map((tab) => (
              <button key={tab.id} type="button" aria-pressed={tab.id === filter} onClick={() => setFilter(tab.id)}>
                {tab.title} <span>{items.filter((entry) => entry.bucket === tab.id).length}</span>
              </button>
            ))}
          </div>
          {selected.length ? (
            <ul className="studio-rows">
              {selected.slice(0, 4).map(({ post, variant, label, text, bucket }) => (
                <li key={post.id}>
                  <Link className="studio-post" to="/app/posts/$id" params={{ id: post.id }}>
                    {post.media.filter(asset => asset.mimeType.startsWith("image/")).slice(0, 1).map(asset =>
                      <img key={asset.id} className="studio-thumb" loading="lazy" src={"/api/media/" + asset.id} alt="" />
                    )}
                    <span className="studio-row-icon">{bucket === "published" ? <Check size={18} /> : <FileText size={18} />}</span>
                    <span className="studio-row-text"><strong className="line-clamp-2">{post.title}</strong><small>{label} · {dayFormat.format(new Date(post.updatedAt))}</small></span>
                    <ArrowRight size={16} />
                  </Link>
                  {bucket === "ready" && variant && (
                    <button className="studio-copy" type="button"
                      aria-label={`Szöveg másolása: ${post.title}`}
                      onClick={() => void copyText(text).then(
                        () => toast.success("A szöveg a vágólapra került."),
                        () => toast.error("A böngésző nem engedte a másolást. Nyisd meg a posztot a szöveghez."),
                      )}><Clipboard size={18} /></button>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="studio-empty">{{
            working: "Most nincs félbemaradt posztod.",
            ready: "Itt jelennek meg a másolható posztok.",
            published: "A közzétettnek jelölt posztok itt jelennek meg.",
          }[filter]}</p>}
        </section>

        <section className="studio-upcoming" aria-labelledby="studio-upcoming-title">
          <header className="studio-section-heading"><h2 id="studio-upcoming-title">A következő 7 nap</h2></header>
          {next.length ? (
            <ul className="studio-rows">
              {next.map((item) => (
                <li key={item.id}>
                  <Link className="studio-post" to={item.postId ? "/app/posts/$id" : "/app/weekly"}
                    params={item.postId ? { id: item.postId } : undefined}>
                    <span className="studio-row-icon"><CalendarDays size={18} /></span>
                    <span className="studio-row-text"><strong>{item.postTitle || item.topic}</strong>
                      <small>{dayFormat.format(new Date(`${item.date}T12:00:00Z`))}{item.time && ` · ${item.time}`}</small></span>
                    <ArrowRight size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="studio-empty">Még nincs bejegyzés a következő napokra.</p>}
          <Link className="studio-panel-link" to="/app/weekly"><Pencil size={16} /> Heti terv megnyitása</Link>
          {mode === "detailed" && <Link className="studio-panel-link" to="/app/calendar"><CalendarDays size={16} /> Naptár megnyitása</Link>}
        </section>
      </div>
    </div>
  );
}
