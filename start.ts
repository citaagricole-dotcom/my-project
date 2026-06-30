import { createFileRoute, useRouter, useSearch } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useEffect, useMemo, useState } from "react";
import {
  Article,
  Client,
  Facture,
  LigneFacture,
  formatFCFA,
  getArticles,
  getClients,
  getFactures,
  getParams,
  nextNumero,
  saveFacture,
  useStoreSync,
} from "@/lib/store";
import { Plus, Trash2, Save, Printer } from "lucide-react";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/devis")({
  head: () => ({ meta: [{ title: "Nouveau Devis - Facturier" }] }),
  validateSearch: (s: Record<string, unknown>) => ({ id: (s.id as string) || undefined }),
  component: FacturierPage,
});

const EMPTY_LIGNE: LigneFacture = { ref: "", qte: 0, designation: "", prix: 0, remise: 0 };

function FacturierPage() {
  const router = useRouter();
  const { id } = useSearch({ from: "/devis" });
  const [articles, setArticles] = useState<Article[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [params, setParams] = useState(getParams());

  useStoreSync(() => {
    setArticles(getArticles());
    setClients(getClients());
    setParams(getParams());
  });

  const [facture, setFacture] = useState<Facture>(() => ({
    id: crypto.randomUUID(),
    numero: 1,
    type: "DEVIS",
    date: new Date().toISOString().slice(0, 10),
    client: { nom: "", adresse: "", tel: "", bp: "" },
    objet: "",
    lignes: Array.from({ length: 6 }, () => ({ ...EMPTY_LIGNE })),
    mainOeuvre: 0,
    totalHT: 0,
    totalTTC: 0,
  }));

  useEffect(() => {
    if (id) {
      const f = getFactures().find((x) => x.id === id);
      if (f) {
        setFacture({
          ...f,
          lignes: [...f.lignes, ...Array.from({ length: Math.max(0, 6 - f.lignes.length) }, () => ({ ...EMPTY_LIGNE }))],
        });
      }
    } else {
      setFacture((p) => ({ ...p, numero: nextNumero() }));
    }
  }, [id]);

  const totals = useMemo(() => {
    const ht = facture.lignes.reduce((s, l) => s + (l.prix || 0) * (l.qte || 0) * (1 - (l.remise || 0)), 0);
    const ttc = ht + (facture.mainOeuvre || 0);
    return { ht, ttc };
  }, [facture.lignes, facture.mainOeuvre]);

  const hasRemise = useMemo(() => facture.lignes.some((l) => (l.remise || 0) > 0), [facture.lignes]);

  const setLigne = (i: number, patch: Partial<LigneFacture>) => {
    setFacture((p) => {
      const lignes = [...p.lignes];
      lignes[i] = { ...lignes[i], ...patch };
      return { ...p, lignes };
    });
  };

  const onRefChange = (i: number, ref: string) => {
    const art = articles.find((a) => a.ref.toLowerCase() === ref.toLowerCase());
    if (art) setLigne(i, { ref: art.ref, designation: art.designation, prix: art.prix });
    else setLigne(i, { ref });
  };

  const onClientNomChange = (nom: string) => {
    const c = clients.find((x) => x.nom === nom);
    setFacture((p) => ({ ...p, client: c || { ...p.client, nom } }));
  };

  const addLigne = () =>
    setFacture((p) => ({ ...p, lignes: [...p.lignes, { ...EMPTY_LIGNE }] }));

  const removeLigne = (i: number) =>
    setFacture((p) => ({ ...p, lignes: p.lignes.filter((_, idx) => idx !== i) }));

  const handleSave = () => {
    const cleaned = {
      ...facture,
      totalHT: totals.ht,
      totalTTC: totals.ttc,
      lignes: facture.lignes.filter((l) => l.designation && l.qte > 0),
    };
    if (!cleaned.client.nom) {
      alert("Veuillez renseigner le nom du client.");
      return;
    }
    if (cleaned.lignes.length === 0) {
      alert("Ajoutez au moins une ligne.");
      return;
    }
    saveFacture(cleaned);
    alert(`${cleaned.type} N°${cleaned.numero} enregistré(e).`);
    router.navigate({ to: "/historique" });
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto">
        <div className="no-print flex flex-col md:flex-row md:justify-between md:items-center gap-3 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Éditeur de {facture.type}</h1>
            <p className="text-sm text-muted-foreground">N° {facture.numero}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className="border rounded-md px-3 py-2 bg-card flex-1 min-w-0 sm:flex-none"
              value={facture.type}
              onChange={(e) => setFacture((p) => ({ ...p, type: e.target.value as "DEVIS" | "FACTURE" }))}
            >
              <option value="DEVIS">DEVIS</option>
              <option value="FACTURE">FACTURE</option>
            </select>
            <button
              onClick={() => window.print()}
              className="flex items-center justify-center gap-2 px-4 py-2 border rounded-md hover:bg-accent flex-1 sm:flex-none"
            >
              <Printer size={16} /> Imprimer
            </button>
            <button
              onClick={handleSave}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md font-semibold hover:opacity-90 flex-1 sm:flex-none"
            >
              <Save size={16} /> Enregistrer
            </button>
          </div>
        </div>

        <div className="print-area bg-card rounded-lg shadow-sm border p-4 sm:p-8">
          {/* En-tête */}
          <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4 border-b-4 border-primary pb-4 mb-6">
            <div className="flex items-start gap-4 min-w-0">
              <Logo className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0" />
              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl font-bold text-primary break-words">{params.entreprise}</h2>
                <p className="text-sm font-medium">{params.metier}</p>
                <p className="text-sm break-words">{params.adresse}</p>
                <p className="text-sm">Tél : {params.telephone}</p>
                {params.email && <p className="text-sm break-all">{params.email}</p>}
              </div>
            </div>
            <div className="md:text-right">
              <div className="text-3xl sm:text-4xl font-bold text-primary">{facture.type}</div>
              <div className="text-sm mt-2">N°{" "}
                <input
                  type="number"
                  className="border-b bg-transparent text-sm font-semibold w-24 no-print md:text-right"
                  value={facture.numero}
                  onChange={(e) => setFacture((p) => ({ ...p, numero: Number(e.target.value) }))}
                />
                <span className="hidden print:inline font-semibold">{facture.numero}</span>
              </div>
              <div className="text-sm">
                Date :{" "}
                <input
                  type="date"
                  className="border-b bg-transparent text-sm no-print"
                  value={facture.date}
                  onChange={(e) => setFacture((p) => ({ ...p, date: e.target.value }))}
                />
                <span className="hidden print:inline">
                  {new Date(facture.date).toLocaleDateString("fr-FR")}
                </span>
              </div>
            </div>
          </div>


          {/* Objet */}
          <div className="mb-4">
            <label className="text-xs uppercase text-muted-foreground">Objet</label>
            <input
              className="w-full border-b bg-transparent py-1 font-medium"
              placeholder="Objet du devis (ex : R+1 ELEVATION, DALLE ET ENDUIT)"
              value={facture.objet}
              onChange={(e) => setFacture((p) => ({ ...p, objet: e.target.value }))}
            />
          </div>

          {/* Client */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 bg-muted/40 p-4 rounded-md">
            <div>
              <label className="text-xs uppercase text-muted-foreground">Nom client</label>
              <input
                list="clients-list"
                className="w-full border-b bg-transparent py-1 font-semibold"
                value={facture.client.nom}
                onChange={(e) => onClientNomChange(e.target.value)}
              />
              <datalist id="clients-list">
                {clients.map((c) => <option key={c.nom} value={c.nom} />)}
              </datalist>
            </div>
            <div>
              <label className="text-xs uppercase text-muted-foreground">Adresse</label>
              <input
                className="w-full border-b bg-transparent py-1"
                value={facture.client.adresse}
                onChange={(e) =>
                  setFacture((p) => ({ ...p, client: { ...p.client, adresse: e.target.value } }))
                }
              />
            </div>
            <div>
              <label className="text-xs uppercase text-muted-foreground">Téléphone</label>
              <input
                className="w-full border-b bg-transparent py-1"
                value={facture.client.tel}
                onChange={(e) =>
                  setFacture((p) => ({ ...p, client: { ...p.client, tel: e.target.value } }))
                }
              />
            </div>
          </div>

          {/* Tableau */}
          <div className="overflow-x-auto -mx-4 sm:mx-0">
          <table className="w-full text-sm border-collapse min-w-[640px]">

            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="px-2 py-2 text-left w-20">Réf</th>
                <th className="px-2 py-2 text-right w-20">Qté</th>
                <th className="px-2 py-2 text-left">Désignation</th>
                <th className="px-2 py-2 text-right w-28">Prix unit.</th>
                <th className={`px-2 py-2 text-right w-20 ${!hasRemise ? "hidden print:hidden" : ""}`}>Remise</th>
                <th className="px-2 py-2 text-right w-32">Net Com.</th>
                <th className="no-print w-10"></th>
              </tr>
            </thead>
            <tbody>
              {facture.lignes.map((l, i) => {
                const net = (l.prix || 0) * (l.qte || 0) * (1 - (l.remise || 0));
                return (
                  <tr key={i} className="border-b">
                    <td className="px-1 py-1">
                      <input
                        list="articles-list"
                        className="w-full bg-transparent px-1 py-1"
                        value={l.ref}
                        onChange={(e) => onRefChange(i, e.target.value)}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <input
                        type="number"
                        className="w-full bg-transparent px-1 py-1 text-right"
                        value={l.qte || ""}
                        onChange={(e) => setLigne(i, { qte: Number(e.target.value) })}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <input
                        className="w-full bg-transparent px-1 py-1"
                        value={l.designation}
                        onChange={(e) => setLigne(i, { designation: e.target.value })}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <input
                        type="number"
                        className="w-full bg-transparent px-1 py-1 text-right"
                        value={l.prix || ""}
                        onChange={(e) => setLigne(i, { prix: Number(e.target.value) })}
                      />
                    </td>
                    <td className={`px-1 py-1 ${!hasRemise ? "hidden print:hidden" : ""}`}>
                      <input
                        type="number"
                        step="0.01"
                        className="w-full bg-transparent px-1 py-1 text-right"
                        value={l.remise || ""}
                        onChange={(e) => setLigne(i, { remise: Number(e.target.value) })}
                      />
                    </td>
                    <td className="px-2 py-1 text-right font-medium">{formatFCFA(net)}</td>
                    <td className="no-print text-center">
                      <button
                        onClick={() => removeLigne(i)}
                        className="text-destructive hover:opacity-70"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <datalist id="articles-list">
            {articles.map((a) => <option key={a.ref} value={a.ref}>{a.designation}</option>)}
          </datalist>


          <button
            onClick={addLigne}
            className="no-print mt-3 flex items-center gap-2 text-sm text-primary hover:underline"
          >
            <Plus size={14} /> Ajouter une ligne
          </button>

          {/* Totaux */}
          <div className="mt-6 flex justify-end">
            <div className="w-80 space-y-2">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-3 py-2 border-t">
                <span className="font-medium">Total HT</span>
                <span className="font-semibold">{formatFCFA(totals.ht)}</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-3 py-2 border-t items-center">
                <span className="font-medium">Main d'œuvre agricole</span>
                <input
                  type="number"
                  className="w-32 border-b bg-transparent text-right py-1"
                  value={facture.mainOeuvre || ""}
                  onChange={(e) => setFacture((p) => ({ ...p, mainOeuvre: Number(e.target.value) }))}
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-3 py-3 bg-primary text-primary-foreground px-3 rounded-md">
                <span className="font-bold">TOTAL TTC</span>
                <span className="font-bold text-lg">{formatFCFA(totals.ttc)}</span>
              </div>
            </div>
          </div>

          <div className="mt-12 flex justify-end">
            <div className="text-center">
              <div className="border-b border-foreground/40 w-48 mb-1"></div>
              <span className="text-sm text-muted-foreground">Signature</span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
