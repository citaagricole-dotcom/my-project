import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useEffect, useMemo, useState } from "react";
import {
  Article,
  Client,
  Commande,
  LigneCommande,
  SensCommande,
  StatutCommande,
  appliquerStockCommande,
  deleteCommande,
  formatFCFA,
  getArticles,
  getClients,
  getCommandes,
  getSession,
  nextCommandeNum,
  saveCommande,
  saveLivraison,
  nextLivraisonNum,
  useStoreSync,
} from "@/lib/store";
import { Plus, Trash2, Save, ShoppingCart, Truck, X, PackageCheck, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";

export const Route = createFileRoute("/commandes")({
  head: () => ({ meta: [{ title: "Commandes - CITA" }] }),
  component: CommandesPage,
});

const EMPTY_LIGNE: LigneCommande = { ref: "", designation: "", qte: 0, prix: 0 };

const STATUTS: { v: StatutCommande; label: string; cls: string }[] = [
  { v: "EN_ATTENTE", label: "En attente", cls: "bg-emerald-50 text-emerald-700" },
  { v: "VALIDEE", label: "Validée", cls: "bg-emerald-100 text-emerald-800" },
  { v: "LIVREE", label: "Livrée", cls: "bg-emerald-100 text-emerald-900" },
  { v: "ANNULEE", label: "Annulée", cls: "bg-emerald-200 text-emerald-950" },
];

function CommandesPage() {
  const [list, setList] = useState<Commande[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [edit, setEdit] = useState<Commande | null>(null);

  const refresh = () => {
    setList(getCommandes().sort((a, b) => b.numero - a.numero));
    setArticles(getArticles());
    setClients(getClients());
  };
  useStoreSync(refresh);

  const newCmd = () =>
    setEdit({
      id: crypto.randomUUID(),
      numero: nextCommandeNum(),
      date: new Date().toISOString().slice(0, 10),
      client: { nom: "", adresse: "", tel: "", bp: "" },
      lignes: Array.from({ length: 4 }, () => ({ ...EMPTY_LIGNE })),
      total: 0,
      statut: "EN_ATTENTE",
      notes: "",
      sens: "ENTREE",
      stockApplique: false,
    });

  const appliquer = (c: Commande) => {
    const sess = getSession();
    if (!sess) return alert("Session expirée");
    if (!confirm(`Appliquer ${c.sens === "ENTREE" ? "l'entrée" : "la sortie"} en stock pour la commande N°${c.numero} ?`))
      return;
    try {
      appliquerStockCommande(c, sess.username);
      refresh();
      alert("Stock mis à jour.");
    } catch (e: any) {
      alert(e.message);
    }
  };

  const genererLivraison = (c: Commande) => {
    saveLivraison({
      id: crypto.randomUUID(),
      numero: nextLivraisonNum(),
      date: new Date().toISOString().slice(0, 10),
      commandeId: c.id,
      client: c.client,
      adresseLivraison: c.client.adresse,
      transporteur: "",
      lignes: c.lignes,
      statut: "PREPARATION",
      notes: `Issue de commande N°${c.numero}`,
    });
    saveCommande({ ...c, statut: "LIVREE" });
    refresh();
    alert(`Bon de livraison créé pour la commande N°${c.numero}.`);
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <ShoppingCart /> Commandes
            </h1>
            <p className="text-sm text-muted-foreground">{list.length} commande(s)</p>
          </div>
          <button
            onClick={newCmd}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md font-semibold hover:opacity-90 self-start sm:self-auto"
          >
            <Plus size={16} /> Nouvelle commande
          </button>
        </div>

        <div className="bg-card border rounded-lg overflow-x-auto shadow-sm">
          <table className="w-full text-sm min-w-[820px]">


            <thead className="bg-muted">
              <tr>
                <th className="px-3 py-2 text-left">N°</th>
                <th className="px-3 py-2 text-left">Date</th>
                <th className="px-3 py-2 text-left">Sens</th>
                <th className="px-3 py-2 text-left">Client</th>
                <th className="px-3 py-2 text-right">Articles</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-left">Statut</th>
                <th className="px-3 py-2 text-left">Stock</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const st = STATUTS.find((s) => s.v === c.statut)!;
                const SensIcon = c.sens === "ENTREE" ? ArrowDownToLine : ArrowUpFromLine;
                const sensCls = c.sens === "ENTREE" ? "text-emerald-700 bg-emerald-100" : "text-emerald-800 bg-emerald-100";
                return (
                  <tr key={c.id} className="border-t hover:bg-muted/40">
                    <td className="px-3 py-2 font-mono">{c.numero}</td>
                    <td className="px-3 py-2">{new Date(c.date).toLocaleDateString("fr-FR")}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${sensCls}`}>
                        <SensIcon size={12} /> {c.sens === "ENTREE" ? "Entrée" : "Sortie"}
                      </span>
                    </td>
                    <td className="px-3 py-2">{c.client.nom}</td>
                    <td className="px-3 py-2 text-right">{c.lignes.length}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatFCFA(c.total)}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-3 py-2">
                    {c.stockApplique ? (
                      <span className="text-xs text-emerald-700 font-medium">✓ Appliqué</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                    </td>
                    <td className="px-3 py-2 text-right space-x-2 whitespace-nowrap">
                      <button onClick={() => setEdit(c)} className="text-primary hover:underline">
                        Ouvrir
                      </button>
                      {!c.stockApplique && c.statut !== "ANNULEE" && (
                      <button
                        onClick={() => appliquer(c)}
                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                      >
                          <PackageCheck size={14} /> Appliquer
                        </button>
                      )}
                      {c.sens === "SORTIE" && c.statut !== "LIVREE" && c.statut !== "ANNULEE" && (
                        <button
                          onClick={() => genererLivraison(c)}
                          className="inline-flex items-center gap-1 text-emerald-600 hover:underline"
                        >
                          <Truck size={14} /> Livrer
                        </button>
                      )}
                      <button
                        onClick={() => {
                          if (confirm(`Supprimer commande N°${c.numero} ?`)) {
                            deleteCommande(c.id);
                            refresh();
                          }
                        }}
                        className="inline-flex items-center gap-1 text-destructive hover:underline"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {list.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-muted-foreground">
                    Aucune commande.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {edit && (
          <CommandeEditor
            value={edit}
            articles={articles}
            clients={clients}
            onClose={() => setEdit(null)}
            onSaved={() => {
              setEdit(null);
              refresh();
            }}
          />
        )}
      </div>
    </AppShell>
  );
}

function CommandeEditor({
  value,
  articles,
  clients,
  onClose,
  onSaved,
}: {
  value: Commande;
  articles: Article[];
  clients: Client[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [c, setC] = useState<Commande>(value);

  const total = useMemo(
    () => c.lignes.reduce((s, l) => s + (l.qte || 0) * (l.prix || 0), 0),
    [c.lignes],
  );

  const setLigne = (i: number, p: Partial<LigneCommande>) =>
    setC((x) => ({ ...x, lignes: x.lignes.map((l, idx) => (idx === i ? { ...l, ...p } : l)) }));

  const onRef = (i: number, ref: string) => {
    const a = articles.find((x) => x.ref.toLowerCase() === ref.toLowerCase());
    if (a) setLigne(i, { ref: a.ref, designation: a.designation, prix: a.prix });
    else setLigne(i, { ref });
  };

  const onClient = (nom: string) => {
    const f = clients.find((x) => x.nom === nom);
    setC((x) => ({ ...x, client: f || { ...x.client, nom } }));
  };

  const save = () => {
    if (!c.client.nom) return alert("Nom client requis");
    const cleaned = { ...c, total, lignes: c.lignes.filter((l) => l.designation && l.qte > 0) };
    if (cleaned.lignes.length === 0) return alert("Ajoutez au moins une ligne");
    saveCommande(cleaned);
    onSaved();
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-auto">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 p-5 border-b sticky top-0 bg-card">
          <h2 className="text-xl font-bold">Commande N° {c.numero}</h2>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Sens</label>
              <select
                className="w-full border rounded px-2 py-1.5"
                value={c.sens}
                disabled={c.stockApplique}
                onChange={(e) => setC((x) => ({ ...x, sens: e.target.value as SensCommande }))}
              >
                <option value="ENTREE">Entrée (réception fournisseur)</option>
                <option value="SORTIE">Sortie (commande client)</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Date</label>
              <input
                type="date"
                className="w-full border rounded px-2 py-1.5"
                value={c.date}
                onChange={(e) => setC((x) => ({ ...x, date: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Client</label>
              <input
                list="cmd-cli"
                className="w-full border rounded px-2 py-1.5"
                value={c.client.nom}
                onChange={(e) => onClient(e.target.value)}
              />
              <datalist id="cmd-cli">
                {clients.map((x) => (
                  <option key={x.nom} value={x.nom} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Statut</label>
              <select
                className="w-full border rounded px-2 py-1.5"
                value={c.statut}
                onChange={(e) => setC((x) => ({ ...x, statut: e.target.value as StatutCommande }))}
              >
                {STATUTS.map((s) => (
                  <option key={s.v} value={s.v}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Adresse</label>
              <input
                className="w-full border rounded px-2 py-1.5"
                value={c.client.adresse}
                onChange={(e) => setC((x) => ({ ...x, client: { ...x.client, adresse: e.target.value } }))}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Téléphone</label>
              <input
                className="w-full border rounded px-2 py-1.5"
                value={c.client.tel}
                onChange={(e) => setC((x) => ({ ...x, client: { ...x.client, tel: e.target.value } }))}
              />
            </div>
          </div>

          <table className="w-full text-sm border">
            <thead className="bg-muted">
              <tr>
                <th className="px-2 py-1 text-left w-24">Réf</th>
                <th className="px-2 py-1 text-left">Désignation</th>
                <th className="px-2 py-1 text-right w-20">Qté</th>
                <th className="px-2 py-1 text-right w-28">Prix</th>
                <th className="px-2 py-1 text-right w-32">Total</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {c.lignes.map((l, i) => (
                <tr key={i} className="border-t">
                  <td className="px-1">
                    <input
                      list="cmd-art"
                      className="w-full bg-transparent px-1 py-1"
                      value={l.ref}
                      onChange={(e) => onRef(i, e.target.value)}
                    />
                  </td>
                  <td className="px-1">
                    <input
                      className="w-full bg-transparent px-1 py-1"
                      value={l.designation}
                      onChange={(e) => setLigne(i, { designation: e.target.value })}
                    />
                  </td>
                  <td className="px-1">
                    <input
                      type="number"
                      className="w-full bg-transparent px-1 py-1 text-right"
                      value={l.qte || ""}
                      onChange={(e) => setLigne(i, { qte: Number(e.target.value) })}
                    />
                  </td>
                  <td className="px-1">
                    <input
                      type="number"
                      className="w-full bg-transparent px-1 py-1 text-right"
                      value={l.prix || ""}
                      onChange={(e) => setLigne(i, { prix: Number(e.target.value) })}
                    />
                  </td>
                  <td className="px-2 text-right font-medium">{formatFCFA((l.qte || 0) * (l.prix || 0))}</td>
                  <td className="text-center">
                    <button
                      onClick={() => setC((x) => ({ ...x, lignes: x.lignes.filter((_, idx) => idx !== i) }))}
                      className="text-destructive"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <datalist id="cmd-art">
            {articles.map((a) => (
              <option key={a.ref} value={a.ref}>
                {a.designation}
              </option>
            ))}
          </datalist>
          <button
            onClick={() => setC((x) => ({ ...x, lignes: [...x.lignes, { ...EMPTY_LIGNE }] }))}
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            <Plus size={14} /> Ajouter une ligne
          </button>

          <div>
            <label className="text-xs text-muted-foreground">Notes</label>
            <textarea
              className="w-full border rounded px-2 py-1.5"
              rows={2}
              value={c.notes}
              onChange={(e) => setC((x) => ({ ...x, notes: e.target.value }))}
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 bg-primary text-primary-foreground px-4 py-3 rounded">
            <span className="font-bold">TOTAL</span>
            <span className="font-bold text-lg">{formatFCFA(total)}</span>
          </div>
        </div>
        <div className="p-5 border-t flex justify-end gap-2 sticky bottom-0 bg-card">
          <button onClick={onClose} className="px-4 py-2 border rounded hover:bg-muted">
            Annuler
          </button>
          <button
            onClick={save}
            className="px-4 py-2 bg-primary text-primary-foreground rounded font-semibold flex items-center gap-2"
          >
            <Save size={16} /> Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}
