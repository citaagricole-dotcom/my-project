import { Link, useRouterState } from "@tanstack/react-router";
import { ReactNode, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getStoreError, useStoreSync } from "@/lib/store";
import { useIsAdmin } from "@/lib/roles";
import { Logo } from "@/components/Logo";
import {
  LogOut,
  FileText,
  Package,
  Users,
  History,
  PlusCircle,
  Truck,
  ShoppingCart,
  Receipt,
  Settings,
  FolderKanban,
  Menu,
  LayoutDashboard,
  Sprout,
  ShieldCheck,
} from "lucide-react";


export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [user, setUser] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // Force re-render quand le cache Firestore change (temps réel multi-appareils).
  useStoreSync();
  const storeError = getStoreError();
  const isAdmin = useIsAdmin();

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.classList.toggle("is-admin", isAdmin);
    return () => document.body.classList.remove("is-admin");
  }, [isAdmin]);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u ? (u.email ?? u.uid) : null);
    });
  }, []);


  // Close mobile drawer on navigation
  useEffect(() => {
    setOpen(false);
  }, [path]);

  const nav = [
    { to: "/", label: "Accueil", icon: LayoutDashboard },
    { to: "/fermes", label: "Fermes", icon: Sprout },
    { to: "/devis", label: "Devis / Facture", icon: PlusCircle },
    { to: "/projets", label: "Projets", icon: FolderKanban },
    { to: "/ventes", label: "Ventes", icon: Receipt },
    { to: "/commandes", label: "Commandes", icon: ShoppingCart },
    { to: "/livraisons", label: "Livraisons", icon: Truck },
    { to: "/magasin", label: "Magasin & Stock", icon: Package },
    { to: "/historique", label: "Historique", icon: History },
    { to: "/clients", label: "Clients", icon: Users },
    ...(isAdmin ? [{ to: "/admin", label: "Administration", icon: ShieldCheck }] : []),
    { to: "/parametres", label: "Paramètres", icon: Settings },
  ];


  const Sidebar = (
    <>
      <div className="p-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3 min-w-0">
          <Logo className="w-12 h-12 object-contain shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-lg leading-tight flex items-center gap-1">
              <FileText size={14} /> CITA
            </div>
            <div className="text-xs opacity-70 truncate">EXPERTISE AGRICOLE</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {nav.map((n) => {
          const active = path === n.to;
          const Icon = n.icon;
          return (
            <Link
              key={n.to}
              to={n.to}
              className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                active
                  ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold"
                  : "hover:bg-sidebar-accent"
              }`}
            >
              <Icon size={18} />
              <span className="truncate">{n.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-3 border-t border-sidebar-border">
        <div className="text-xs opacity-70 mb-2 truncate">Connecté : {user}</div>
        <button
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-sidebar-accent"
          onClick={() => {
            signOut(auth).catch(() => {});
          }}
        >
          <LogOut size={16} /> Déconnexion
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop sidebar (≥ lg pour laisser plus d'espace sur tablette) */}
      <aside className="no-print hidden lg:flex w-64 bg-sidebar text-sidebar-foreground flex-col shrink-0">
        {Sidebar}
      </aside>

      {/* Mobile overlay */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50 no-print"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={`no-print lg:hidden fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-sidebar-foreground flex flex-col transition-transform duration-200 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {Sidebar}
      </aside>

      <main className="flex-1 min-w-0 overflow-auto">
        {/* Mobile topbar */}
        <div className="no-print lg:hidden sticky top-0 z-30 bg-sidebar text-sidebar-foreground flex items-center gap-3 px-4 py-3 border-b border-sidebar-border">
          <button
            onClick={() => setOpen(true)}
            aria-label="Menu"
            className="p-1.5 rounded hover:bg-sidebar-accent"
          >
            <Menu size={20} />
          </button>
          <div className="font-bold flex items-center gap-2">
            <FileText size={16} /> CITA
          </div>
        </div>
        {storeError && (
          <div className="no-print sticky top-0 lg:top-0 z-20 bg-destructive text-destructive-foreground px-4 py-2 text-sm font-medium">
            ⚠ Synchronisation Firebase échouée : {storeError}. Vos modifications ne sont PAS enregistrées en ligne. Vérifiez les règles Firestore (chemin attendu&nbsp;: <code className="font-mono">workspaces/cita/collections/&#123;document=**&#125;</code>).
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
