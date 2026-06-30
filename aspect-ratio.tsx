import { useEffect, useState, type ReactNode } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";

import { auth } from "@/lib/firebase";
import { cleanupUserStore, initUserStore } from "@/lib/store";
import { Logo } from "@/components/Logo";

export function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [storeReady, setStoreReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      setErr("");
      if (u) {
        setStoreReady(false);
        try {
          await initUserStore(u.uid);
          setStoreReady(true);
        } catch (e) {
          console.error("initUserStore", e);
          setErr(
            "Impossible de charger vos données en ligne. Vérifiez les règles Firestore : tout utilisateur connecté doit pouvoir lire/écrire workspaces/cita/collections/{nom}.",
          );
          setStoreReady(false);
        }
      } else {
        await cleanupUserStore();
        setStoreReady(false);
      }
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };


  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        Chargement…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sidebar to-primary p-4">
        <form
          onSubmit={submit}
          className="bg-card rounded-xl shadow-2xl p-8 w-full max-w-md space-y-5"
        >
          <div className="flex flex-col items-center gap-2 mb-2">
            <Logo className="w-24 h-24 object-contain" />
            <h1 className="text-2xl font-bold text-foreground">CITA — Connexion</h1>
            <p className="text-sm text-muted-foreground text-center">
              Accès réservé. Contactez l'administrateur pour obtenir un compte.
            </p>
          </div>
          <div>
            <label htmlFor="auth-email" className="text-sm font-medium block mb-1">Email</label>
            <input
              id="auth-email"
              type="email"
              required
              className="w-full border rounded-md px-3 py-2 bg-input/30"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="text-sm font-medium block mb-1">Mot de passe</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              className="w-full border rounded-md px-3 py-2 bg-input/30"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <button
            disabled={busy}
            className="w-full bg-primary text-primary-foreground rounded-md py-2.5 font-semibold hover:opacity-90 disabled:opacity-50"
          >
            Se connecter
          </button>
          <p className="text-xs text-muted-foreground text-center">
            Mot de passe oublié ou pas encore de compte ? Contactez l'administrateur CITA.
          </p>
        </form>
      </div>
    );
  }


  if (!storeReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-lg rounded-xl border bg-card p-6 text-center shadow-sm">
          <p className="text-muted-foreground">Chargement de vos données…</p>
          {err && (
            <>
              <p className="mt-4 text-sm text-destructive">{err}</p>
              <button
                className="mt-4 rounded-md border px-4 py-2 text-sm font-semibold hover:bg-accent"
                onClick={() => cleanupUserStore().finally(() => signOut(auth))}
              >
                Se reconnecter
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}