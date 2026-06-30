import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useEffect, useMemo, useState } from "react";
import {
  Article,
  Client,
  LigneVente,
  Vente,
  deleteVente,
  enregistrerVente,
  formatFCFA,
  getArticles,
  getClients,
  getSession,
  getVentes,
  nextVenteNum,
  useStoreSync,
} from "@/lib/store";
import { Plus, Trash2, Printer } from "lucide-react";

export const Route = createFileRoute("/ventes")({
  head: () => ({ meta: [{ title: "Ventes" }] }),
  component: VentesPage,
});

const EMPTY: LigneVente = { ref: "", designation: "", qte: 0, prix: 0 };

function VentesPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [client, setClient] = useState("");
  const [paiement, setPaiement] = useState<Vente["paiement"]>("ESPECES");
  const [lignes, setLignes] = useState<LigneVente[]>([{ ...EMPTY }]);

  const refresh = () => {
    setArticles(getArticles());
    setClients(getClients());
    setVentes(getVentes());
  };
  useStoreSync(refresh);

  const total = useMemo(() => lignes.reduce((s, l) => s + l.prix * l.qte, 0), [lignes]);

  const setL = (i: number, patch: Partial<LigneVente>) =>
    setLignes((p) => p.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const onRef = (i: number, ref: string) => {
    const a = articles.find((x) => x.ref.toLowerCase() === ref.toLowerCase());
    if (a) setL(i, { ref: a.ref, designation: a.designation, prix: a.prix });
    else setL(i, { ref });
  };

  const submit = () => {
    const sess = getSession();
    if (!sess) return alert("Session expirée");
    if (!client) return alert("Nom du client requis");
    const valid = lignes.filter((l) => l.ref && l.qte > 0);
    if (!valid.length) return alert("Ajoutez au moins une ligne valide");
    try {
      enregistrerVente({
        id: crypto.randomUUID(),
        numero: nextVenteNum(),
        date: new Date().toISOString().slice(0, 10),
        client,
        lignes: valid,
        total: valid.reduce((s, l) => s + l.prix * l.qte, 0),
        paiement,
        utilisateur: sess.username,
      });
      setClient("");
      setLignes([{ ...EMPTY }]);
      refresh();
      alert("Vente enregistrée. Le stock a été mis à jour.");
    } catch (e: any) {
      alert(e.message);
    }
  };

  const remove = (id: string) => {
    if (!confirm("Supprimer cette vente ?")) return;
    deleteVente(id);
    refresh();
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto">
        <h1 className="text-xl sm:text-2xl font-bold mb-1">Ventes</h1>
        <p className="text-sm text-muted-foreground mb-4">
          Enregistrement des ventes — décrémente automatiquement le stock
        </p>

        <div className="bg-card border rounded-lg p-4 mb-6 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div>
              <label className="text-xs text-muted-foreground">Client</label>
              <input
                list="vente-clients"
                className="w-full border rounded-md px-2 py-2 bg-background"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="Tapez ou sélectionnez..."
              />
              <datalist id="vente-clients">
                {clients.map((c) => (
                  <option key={c.nom} value={c.nom}>
                    {c.tel}
                  </option>
                ))}
              </datalist>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Paiement</label>
              <select
                className="w-full border rounded-md px-2 py-2 bg-background"
                value={paiement}
                onChange={(e) => setPaiement(e.target.value as Vente["paiement"])}
              >
                <option value="ESPECES">Espèces</option>
                <option value="MOBILE">Mobile Money</option>
                <option value="CHEQUE">Chèque</option>
                <option value="VIREMENT">Virement</option>
              </select>
            </div>
            <div className="sm:self-end text-right">
              <div className="text-xs text-muted-foreground">Total</div>
              <div className="text-2xl font-bold text-primary">{formatFCFA(total)}</div>
            </div>
          </div>

          <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-muted">
              <tr>
                <th className="px-2 py-2 text-left w-24">Réf</th>
                <th className="px-2 py-2 text-left">Désignation</th>
                <th className="px-2 py-2 text-right w-24">Qté</th>
                <th className="px-2 py-2 text-right w-32">Prix unit.</th>
                <th className="px-2 py-2 text-right w-32">Sous-total</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={i} className="border-t">
                  <td className="px-1 py-1">
                    <input list="vente-refs" className="w-full bg-transparent px-1 py-1" value={l.ref}
                      onChange={(e) => onRef(i, e.target.value)} />
                  </td>
                  <td className="px-1 py-1">
                    <input className="w-full bg-transparent px-1 py-1" value={l.designation}
                      onChange={(e) => setL(i, { designation: e.target.value })} />
                  </td>
                  <td className="px-1 py-1">
                    <input type="number" className="w-full bg-transparent px-1 py-1 text-right" value={l.qte || ""}
                      onChange={(e) => setL(i, { qte: Number(e.target.value) })} />
                  </td>
                  <td className="px-1 py-1">
                    <input type="number" className="w-full bg-transparent px-1 py-1 text-right" value={l.prix || ""}
                      onChange={(e) => setL(i, { prix: Number(e.target.value) })} />
                  </td>
                  <td className="px-2 py-1 text-right font-medium">{formatFCFA(l.qte * l.prix)}</td>
                  <td className="text-center">
                    <button onClick={() => setLignes((p) => p.filter((_, idx) => idx !== i))} className="text-destructive">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <datalist id="vente-refs">
            {articles.map((a) => <option key={a.ref} value={a.ref}>{a.designation} ({a.qte} dispo)</option>)}
          </datalist>
          </div>


          <div className="flex flex-col sm:flex-row sm:justify-between gap-3 mt-3">
            <button onClick={() => setLignes((p) => [...p, { ...EMPTY }])}
              className="flex items-center gap-2 text-sm text-primary hover:underline">
              <Plus size={14} /> Ajouter une ligne
            </button>
            <button onClick={submit} className="px-4 py-2 bg-primary text-primary-foreground rounded-md font-semibold hover:opacity-90">
              Enregistrer la vente
            </button>
          </div>
        </div>

        <h2 className="font-semibold mb-2">Historique des ventes</h2>
        <div className="bg-card border rounded-lg overflow-x-auto shadow-sm">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-muted">
              <tr>
                <th className="px-3 py-2 text-left">N°</th>
                <th className="px-3 py-2 text-left">Date</th>
                <th className="px-3 py-2 text-left">Client</th>
                <th className="px-3 py-2 text-left">Paiement</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-left">Vendeur</th>
                <th className="w-20"></th>
              </tr>
            </thead>
            <tbody>
              {ventes.length === 0 && (
                <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">Aucune vente</td></tr>
              )}
              {ventes.map((v) => (
                <tr key={v.id} className="border-t">
                  <td className="px-3 py-2 font-semibold">#{v.numero}</td>
                  <td className="px-3 py-2">{new Date(v.date).toLocaleDateString("fr-FR")}</td>
                  <td className="px-3 py-2">{v.client}</td>
                  <td className="px-3 py-2">{v.paiement}</td>
                  <td className="px-3 py-2 text-right font-semibold">{formatFCFA(v.total)}</td>
                  <td className="px-3 py-2"><span className="px-2 py-0.5 bg-accent rounded text-xs">{v.utilisateur}</span></td>
                  <td className="text-center">
                    <button onClick={() => remove(v.id)} className="text-destructive">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
