import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useEffect, useState } from "react";
import { initializeApp, getApp, getApps, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { useStoreSync, getStaffUsers, setStaffUsers } from "@/lib/store";

import { ADMIN_EMAIL, ROLE_LABELS, useIsAdmin, type Role, type UserRecord } from "@/lib/roles";
import { ShieldCheck, Plus, Trash2, Mail, UserCog } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Administration - CITA" }] }),
  component: AdminPage,
});

function AdminPage() {
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [role, setRole] = useState<Role>("ouvrier");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const refresh = () => setUsers(getStaffUsers<UserRecord>());
  useStoreSync(refresh);

  useEffect(() => {
    if (!isAdmin) navigate({ to: "/" });
  }, [isAdmin, navigate]);

  if (!isAdmin) return null;

  async function addUser() {
    setMsg(null);
    if (!email.trim() || !nom.trim() || password.length < 6) {
      setMsg({ type: "err", text: "Email, nom et mot de passe (≥6 caractères) requis." });
      return;
    }
    setBusy(true);
    // App Firebase secondaire pour ne PAS déconnecter l'admin actuel
    const primary = getApp();
    const secondaryName = `secondary-${Date.now()}`;
    const secondary = initializeApp(primary.options, secondaryName);
    const secondaryAuth = getAuth(secondary);
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
      try {
        await sendPasswordResetEmail(secondaryAuth, email.trim());
      } catch {
        // si l'envoi d'email échoue on continue, l'admin a déjà donné le mot de passe
      }
      const rec: UserRecord = {
        id: cred.user.uid,
        email: email.trim(),
        nom: nom.trim(),
        role,
        dateCreation: new Date().toISOString().slice(0, 10),
      };
      setStaffUsers([...getStaffUsers<UserRecord>(), rec]);
      setEmail(""); setNom(""); setPassword(""); setRole("ouvrier");
      setMsg({ type: "ok", text: `Utilisateur ${rec.email} créé. Un email pour définir/réinitialiser son mot de passe lui a été envoyé.` });
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Erreur lors de la création" });
    } finally {
      try { await secondaryAuth.signOut(); } catch { /* ignore */ }
      await deleteApp(secondary).catch(() => {});
      // garde-fou : si l'instance secondaire avait été restaurée du cache
      if (getApps().find((a) => a.name === secondaryName)) {
        await deleteApp(getApp(secondaryName)).catch(() => {});
      }
      setBusy(false);
    }
  }

  function updateRole(id: string, newRole: Role) {
    const list = getStaffUsers<UserRecord>().map((u: UserRecord) => u.id === id ? { ...u, role: newRole } : u);
    setStaffUsers(list);
  }

  function removeUser(id: string) {
    if (!confirm("Supprimer cet utilisateur de la liste ? (Son compte Firebase Auth devra être supprimé manuellement dans la Console Firebase)")) return;
    setStaffUsers(getStaffUsers<UserRecord>().filter((u: UserRecord) => u.id !== id));
  }

  async function resendReset(userEmail: string) {
    try {
      const { auth } = await import("@/lib/firebase");
      await sendPasswordResetEmail(auth, userEmail);
      setMsg({ type: "ok", text: `Email de réinitialisation envoyé à ${userEmail}.` });
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Erreur d'envoi" });
    }
  }

  return (
    <AppShell>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="text-emerald-600" /> Administration CITA
          </h1>
          <p className="text-sm text-muted-foreground">
            Espace réservé à l'administrateur ({ADMIN_EMAIL}). Vous pouvez créer des utilisateurs, leur attribuer un rôle, et supprimer des documents dans toute l'application.
          </p>
        </div>

        <div className="bg-card border rounded-lg p-5 shadow-sm space-y-3">
          <h2 className="font-semibold flex items-center gap-2"><Plus size={18} /> Ajouter un utilisateur</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Nom complet</label>
              <input className="w-full mt-1 border rounded-md px-3 py-2 bg-background" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex: Mamadou Diop" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Email</label>
              <input type="email" className="w-full mt-1 border rounded-md px-3 py-2 bg-background" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="utilisateur@exemple.com" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Mot de passe initial (≥6 car.)</label>
              <input type="text" className="w-full mt-1 border rounded-md px-3 py-2 bg-background font-mono" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Communiqué à l'utilisateur" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Rôle</label>
              <select className="w-full mt-1 border rounded-md px-3 py-2 bg-background" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {(Object.keys(ROLE_LABELS) as Role[]).filter((r) => r !== "admin").map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            onClick={addUser}
            disabled={busy}
            className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-md font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            <Plus size={16} /> {busy ? "Création…" : "Créer l'utilisateur + envoyer l'invitation"}
          </button>
          {msg && (
            <p className={`text-sm ${msg.type === "ok" ? "text-emerald-700" : "text-destructive"}`}>{msg.text}</p>
          )}
          <p className="text-xs text-muted-foreground">
            L'utilisateur recevra un email de Firebase pour (ré)initialiser son mot de passe. Communiquez-lui aussi le mot de passe initial ci-dessus s'il ne reçoit pas l'email.
          </p>
        </div>

        <div className="bg-card border rounded-lg shadow-sm overflow-hidden">
          <div className="p-4 border-b flex items-center gap-2"><UserCog size={18} /> <h2 className="font-semibold">Utilisateurs ({users.length})</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted text-xs">
                <tr>
                  <th className="p-2 text-left">Nom</th>
                  <th className="p-2 text-left">Email</th>
                  <th className="p-2 text-left">Rôle</th>
                  <th className="p-2 text-left">Créé le</th>
                  <th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="p-2 font-medium">{u.nom}</td>
                    <td className="p-2">{u.email}</td>
                    <td className="p-2">
                      <select value={u.role} onChange={(e) => updateRole(u.id, e.target.value as Role)} className="border rounded px-2 py-1 bg-background text-xs">
                        {(Object.keys(ROLE_LABELS) as Role[]).filter((r) => r !== "admin").map((r) => (
                          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2 text-muted-foreground">{u.dateCreation}</td>
                    <td className="p-2 text-right whitespace-nowrap">
                      <button onClick={() => resendReset(u.email)} className="text-emerald-700 hover:bg-emerald-50 p-1 rounded mr-1" title="Renvoyer l'email de réinitialisation">
                        <Mail size={14} />
                      </button>
                      <button onClick={() => removeUser(u.id)} className="text-red-600 hover:bg-red-50 p-1 rounded" title="Supprimer de la liste">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Aucun utilisateur ajouté. Le premier admin reste celui défini dans le code (<code>{ADMIN_EMAIL}</code>).</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
