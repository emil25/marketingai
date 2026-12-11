import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { requireCurrentUser, logoutUser } from "@/lib/auth.functions";
import { getThemePreference } from "@/lib/theme.functions";
import { getChannelConnections } from "@/lib/channel.functions";
import {
  LayoutDashboard,
  Store,
  Radio,
  Image as ImageIcon,
  Plus,
  Megaphone,
  Search,
  Settings,
  LogOut,
  ChevronDown,
  Menu,
  X,
  FileText,
  Wallet,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import "@/workspace.css";
import "@/product-refresh.css";
import "@/studio-redesign.css";
import { ModeLayout } from "@/components/mode-layout";
import { getUiPreferences } from "@/lib/ui-mode.functions";
import { getPosts } from "@/lib/post.functions";
import { brandForLanguage, translate } from "@/i18n";

export const Route = createFileRoute("/app")({
  beforeLoad: () => requireCurrentUser(),
  loader: async () => {
    const [auth, themePreference, channels] = await Promise.all([
      requireCurrentUser(),
      getThemePreference(),
      getChannelConnections(),
    ]);
    return { ...auth, themePreference, channels, preferences: await getUiPreferences(), postCount: (await getPosts()).filter((post) => post.variants.some((v) => v.content.trim())).length };
  },
  head: () => ({
    meta: [
      { title: `${brandForLanguage().productName} – a vállalkozásod posztjai` },
      {
        name: "description",
        content: translate("landing.metaDescription"),
      },
    ],
  }),
  component: ModeLayout,
});

type NavItem = {
  to: string;
  params?: { id: string };
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  activePrefixes?: string[];
};

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "MUNKATÉR",
    items: [
      { to: "/app", label: "Áttekintés", icon: LayoutDashboard, exact: true },
      { to: "/app/posts", label: "Posztok", icon: FileText },
      {
        to: "/app/campaigns",
        label: "Kampányok",
        icon: Megaphone,
        activePrefixes: ["/app/campaigns", "/app/planner", "/app/calendar"],
      },
      {
        to: "/app/media",
        label: "Média",
        icon: ImageIcon,
        activePrefixes: ["/app/media", "/app/images"],
      },
      {
        to: "/app/brand",
        label: "Márka",
        icon: Store,
        activePrefixes: ["/app/brand", "/app/ideas", "/app/recommendations"],
      },
      {
        to: "/app/channels",
        label: "Csatornák és eredmények",
        icon: Radio,
        activePrefixes: ["/app/channels", "/app/analytics", "/app/content"],
      },
    ],
  },
];

function SectionNavigation({ path }: { path: string }) {
  const links = /^\/app\/(campaigns|planner|calendar)(\/|$)/.test(path)
    ? [
        { to: "/app/campaigns", label: "Kampányok" },
        { to: "/app/planner", label: "Terv" },
        { to: "/app/calendar", label: "Naptár" },
      ]
    : /^\/app\/(media|images)(\/|$)/.test(path)
      ? [
          { to: "/app/media", label: "Médiatár" },
          { to: "/app/images", label: "Kép készítése" },
        ]
      : /^\/app\/posts(\/|$)/.test(path)
        ? [
            { to: "/app/posts", label: "Mentett posztok" },
            { to: "/app/posts/new", label: "Poszt készítése" },
            ...(path !== "/app/posts/new" && path.startsWith("/app/posts/")
              ? [{ to: path, label: "Poszt szerkesztése" }]
              : []),
          ]
        : /^\/app\/(brand|ideas|recommendations)(\/|$)/.test(path)
          ? [
              { to: "/app/brand", label: "Márkaprofil" },
              { to: "/app/ideas", label: "Ötletek és következő lépések" },
            ]
          : /^\/app\/(channels|analytics|content)(\/|$)/.test(path)
            ? [
                { to: "/app/channels", label: "Csatornák" },
                { to: "/app/analytics", label: "Eredmények" },
              ]
            : [];
  if (!links.length) return null;
  return (
    <nav className="workspace-section-nav" aria-label="Kapcsolódó funkciók">
      {links.map(({ to, label }) => (
        <Link
          key={to}
          to={to}
          aria-current={
            path === to ||
            (to === "/app/ideas" && path === "/app/recommendations") ||
            (to !== "/app/posts" && path.startsWith(to + "/"))
              ? "page"
              : undefined
          }
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

function AppLayout() {
  const auth = Route.useLoaderData();
  const productName = brandForLanguage(auth.activeBrand?.languageMarket).productName;
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isActive = (to: string, exact?: boolean, activePrefixes?: string[]) => {
    if (exact) return path === to;
    return (activePrefixes ?? [to]).some((prefix) =>
      prefix.endsWith("/")
        ? path.startsWith(prefix)
        : path === prefix || path.startsWith(prefix + "/"),
    );
  };

  return (
    <div
      className={`theme-${auth.themePreference ?? "marketingpilot-v2"} marketing-workspace min-h-screen bg-secondary/30`}
    >
      <div className="reference-app-shell">
        <aside className="reference-sidebar fixed inset-y-0 left-0 hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-4 py-5 text-sidebar-foreground lg:flex">
          <Link to="/app" className="reference-brand mb-8 flex items-center gap-3 px-2">
            <div className="grid h-12 w-12 place-items-center rounded-[11px] bg-primary text-primary-foreground font-serif text-2xl font-bold shadow-lg shadow-primary/20">
              M
            </div>
            <div>
              <span className="block font-display text-[19px] font-extrabold tracking-tight">
                {productName}<span className="workspace-version">V2</span>
              </span>
              <span className="block text-[13px] text-sidebar-foreground/70">
                A márkád. Egy helyen.
              </span>
            </div>
          </Link>
          {NAV_GROUPS.map((group) => (
            <div key={group.label || "primary"} className="mb-5">
              {group.label && <SectionLabel>{group.label}</SectionLabel>}
              <NavSection items={group.items} isActive={isActive} />
            </div>
          ))}
          <Link
            to="/app/brand"
            className="reference-brand-switcher mt-auto flex items-center gap-3 rounded-2xl px-3 py-3"
          >
            <span className="reference-brand-avatar">
              {(auth.activeBrand?.name ?? auth.workspace.name).slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm text-sidebar-foreground">
                {auth.activeBrand?.name ?? auth.workspace.name}
              </strong>
              <small className="block truncate text-[11px] text-sidebar-foreground/60">
                Vállalkozás
              </small>
            </span>
            <ChevronDown className="h-4 w-4 text-sidebar-foreground/60" />
          </Link>
          <div className="reference-profile mt-4 border-t border-sidebar-border pt-4 text-xs text-sidebar-foreground/60">
            <div className="workspace-system-links">
              <Link to="/app/subscription" title="Előfizetés">
                <Wallet className="h-3.5 w-3.5" />
                <span>Előfizetés</span>
              </Link>
              {auth.membership.role === "owner" || auth.membership.role === "admin" ? (
                <Link to="/app/admin" title="Admin">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </Link>
              ) : null}
            </div>
            <div className="flex items-center gap-3 px-1">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sidebar-accent text-sm font-semibold text-sidebar-accent-foreground">
                {auth.user.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate font-semibold text-sidebar-foreground">
                  {auth.user.displayName}
                </div>
                <div className="truncate text-[11px] text-sidebar-foreground/55">
                  {auth.user.email}
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 px-1">
              <Link to="/app/settings" className="reference-sidebar-action">
                <Settings className="h-4 w-4" />
                Beállítások
              </Link>
            </div>
          </div>
        </aside>

        <main className="reference-main-column min-w-0 flex-1">
          <header className="reference-header flex items-center justify-between gap-3 px-4 py-4 md:px-9">
            <div className="reference-header-inner">
              <div>
                {path === "/app" || path === "/app/" ? (
                  <>
                    <p className="reference-eyebrow">A TE MARKETINGKÖZPONTOD</p>
                    <h2 className="reference-greeting">
                      Szia, {auth.user.displayName.split(" ")[0]}!
                    </h2>
                    <p className="reference-greeting-sub">
                      Egy jó ötletből legyen következő lépés.
                    </p>
                  </>
                ) : (
                  <div className="workspace-breadcrumb">
                    <Link to="/app">Munkatér</Link>
                    <span>/</span>
                    <strong>
                      {NAV_GROUPS.flatMap((group) => group.items).find((item) =>
                        isActive(item.to, item.exact, item.activePrefixes),
                      )?.label ??
                        {
                          "/app/settings": "Beállítások",
                          "/app/subscription": "Előfizetés",
                          "/app/admin": "Admin",
                        }[path] ??
                        "Munkatér"}
                    </strong>
                  </div>
                )}
              </div>
              <div className="reference-header-actions">
                <Button
                  size="icon"
                  variant="outline"
                  className="reference-icon-button rounded-xl lg:hidden"
                  aria-label="Menü megnyitása"
                  onClick={() => setMobileMenuOpen(true)}
                >
                  <Menu className="h-4 w-4" />
                </Button>
                <Link to="/app/posts" className="reference-search hidden md:flex">
                  <Search className="h-4 w-4" />
                  <span>Posztok keresése</span>
                </Link>
                {path !== "/app/posts/new" && (
                  <Link to="/app/posts/$id" params={{ id: "new" }}>
                    <Button size="sm" className="reference-new-post rounded-xl">
                      <Plus className="mr-1 h-4 w-4" />
                      Új poszt
                    </Button>
                  </Link>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="gap-2" aria-label="Fiók és beállítások">
                      <span className="reference-header-avatar">
                        {auth.user.displayName.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="hidden lg:inline">
                        {auth.user.displayName.split(" ")[0]}
                      </span>
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-56">
                    <DropdownMenuLabel>{auth.user.displayName}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {[
                      { to: "/app/brand", label: "Vállalkozás és márkahang" },
                      { to: "/app/channels", label: "Csatornák" },
                      { to: "/app/analytics", label: "Eredmények" },
                      { to: "/app/recommendations", label: "Következő lépések" },
                      { to: "/app/settings", label: "Fiók és beállítások" },
                      { to: "/", label: "Nyilvános főoldal" },
                    ].map(({ to, label }) => (
                      <DropdownMenuItem asChild key={to}>
                        <Link to={to}>{label}</Link>
                      </DropdownMenuItem>
                    ))}
                    {[{ hash: "password", label: "Jelszócsere" }, { hash: "export", label: "Adatexport" }, { hash: "delete-account", label: "Fiók törlése" }].map(({ hash, label }) => <DropdownMenuItem asChild key={hash}><Link to="/app/settings" hash={hash}>{label}</Link></DropdownMenuItem>)}
                    <DropdownMenuSeparator />
                    <LogoutButton header />
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </header>
          <div className="reference-main p-4 pb-20 md:px-9 lg:pb-10">
            <SectionNavigation path={path} />
            {auth.user.emailVerified === false && auth.user.canUseAi !== true && <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="status">Az AI használatához erősítsd meg az e-mail-címed. <Link to="/verify-email" className="inline-flex min-h-11 items-center font-semibold underline">Megerősítés és e-mail újraküldése →</Link></div>}
            <Outlet />
          </div>
        </main>
        {mobileMenuOpen && (
          <MobileDrawer
            isActive={isActive}
            canAdmin={auth.membership.role === "owner" || auth.membership.role === "admin"}
            productName={productName}
            onClose={() => setMobileMenuOpen(false)}
          />
        )}
        <MobileNav isActive={isActive} />
      </div>
    </div>
  );
}

function LogoutButton({ header = false }: { header?: boolean }) {
  const logout = useServerFn(logoutUser);
  const [busy, setBusy] = useState(false);
  async function handleLogout() {
    if (busy) return;
    setBusy(true);
    try {
      await logout();
      window.location.assign("/");
    } catch {
      toast.error("Nem sikerült kijelentkezni. Kérlek, próbáld újra.");
    } finally {
      setBusy(false);
    }
  }
  if (header)
    return (
      <DropdownMenuItem
        disabled={busy}
        onSelect={(event) => {
          event.preventDefault();
          void handleLogout();
        }}
      >
        <LogOut className="mr-2 h-4 w-4" />
        {busy ? "Kilépés…" : "Kijelentkezés"}
      </DropdownMenuItem>
    );
  return (
    <Button
      size="sm"
      variant={header ? "outline" : "ghost"}
      className={header ? "workspace-header-logout" : "reference-sidebar-action rounded-lg"}
      aria-label="Kijelentkezés"
      title="Kijelentkezés"
      disabled={busy}
      onClick={() => void handleLogout()}
    >
      <LogOut className="h-4 w-4" />
      {busy ? "Kilépés…" : "Kijelentkezés"}
    </Button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/50">
      {children}
    </div>
  );
}
function NavSection({
  items,
  isActive,
  onNavigate,
}: {
  items: NavItem[];
  isActive: (to: string, exact?: boolean, activePrefixes?: string[]) => boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className="space-y-1">
      {items.map((n) => (
        <Link
          key={n.to}
          to={n.to}
          params={n.params}
          title={n.label}
          aria-label={n.label}
          onClick={onNavigate}
          className={`group flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm transition ${
            isActive(n.to, n.exact, n.activePrefixes)
              ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium shadow-sm"
              : "text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
          }`}
        >
          <n.icon className="h-4 w-4 opacity-80 transition group-hover:opacity-100" />
          <span>{n.label}</span>
        </Link>
      ))}
    </nav>
  );
}

function MobileDrawer({
  isActive,
  canAdmin,
  productName,
  onClose,
}: {
  isActive: (to: string, exact?: boolean, activePrefixes?: string[]) => boolean;
  canAdmin: boolean;
  productName: string;
  onClose: () => void;
}) {
  return (
    <>
      <button
        type="button"
        aria-label="Menü bezárása"
        className="reference-mobile-drawer-backdrop lg:hidden"
        onClick={onClose}
      />
      <aside className="reference-mobile-drawer lg:hidden" aria-label="Mobil navigáció">
        <div className="flex items-center justify-between">
          <Link to="/app" className="reference-brand flex items-center gap-3" onClick={onClose}>
            <div className="grid h-11 w-11 place-items-center rounded-[11px] bg-primary text-primary-foreground font-serif text-2xl font-bold">
              M
            </div>
            <div>
              <span className="block font-display text-[17px] font-extrabold uppercase tracking-tight">
                {productName}
              </span>
              <span className="block text-[11px] uppercase tracking-[0.08em] text-sidebar-foreground/70">
                AI marketing-munkatér
              </span>
            </div>
          </Link>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="reference-mobile-drawer-close"
            aria-label="Menü bezárása"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="workspace-mobile-groups mt-8 space-y-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <SectionLabel>{group.label}</SectionLabel>
              <NavSection items={group.items} isActive={isActive} onNavigate={onClose} />
            </div>
          ))}
        </div>
        <div className="mt-auto border-t border-sidebar-border pt-5 text-sm text-sidebar-foreground/70">
          <div className="workspace-system-links">
            <Link to="/app/subscription" onClick={onClose}>
              Előfizetés
            </Link>
            {canAdmin && (
              <Link to="/app/admin" onClick={onClose}>
                Admin
              </Link>
            )}
          </div>
          <Link to="/app/settings" onClick={onClose} className="reference-mobile-drawer-action">
            <Settings className="h-4 w-4" />
            Beállítások
          </Link>
          <LogoutButton />
        </div>
      </aside>
    </>
  );
}

function MobileNav({
  isActive,
}: {
  isActive: (to: string, exact?: boolean, activePrefixes?: string[]) => boolean;
}) {
  const items = NAV_GROUPS[0].items.filter((item) => item.to !== "/app/channels");
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    // Hide the fixed bar while typing so it cannot cover a focused field.
    const editable = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLInputElement &&
          !["checkbox", "radio", "button", "submit", "file", "range", "color", "hidden"].includes(
            target.type,
          )));
    const focus = (event: FocusEvent) => setEditing(editable(event.target));
    const blur = (event: FocusEvent) => setEditing(editable(event.relatedTarget));
    setEditing(editable(document.activeElement));
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    return () => {
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
    };
  }, []);
  return (
    <nav
      aria-label="Mobil navigáció"
      data-editing={editing}
      className="workspace-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 p-2 shadow-[0_-8px_30px_rgba(44,35,90,.08)] backdrop-blur lg:hidden"
    >
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          params={item.params}
          aria-label={item.label}
          className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold ${isActive(item.to, item.exact, item.activePrefixes) ? "bg-brand-soft text-primary" : "text-muted-foreground"}`}
        >
          <item.icon className="h-4 w-4" />
          <span>
            {item.to === "/app/channels"
              ? "Csatornák"
              : item.to === "/app/campaigns"
                ? "Kampány"
                : item.label}
          </span>
        </Link>
      ))}
    </nav>
  );
}
