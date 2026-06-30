import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useEffect, useState } from "react";
import { Client, getClients, setClients, useStoreSync } from "@/lib/store";
import { Plus, Trash2, Save } from "lucide-react";

export const Route = createFileRoute("/clients")({
  head: () => ({ meta: [{ title: "Clients - Facturier" }] }),
  component: ClientsPage,
});

function ClientsPage() {
  const [list, setList] = useState<Client[]>([]);
  useStoreSync(() => setList(getClients()));

  const update = (i: number, patch: Partial<Client>) =>
    setList((p) => p.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  const add = () => setList((p) => [...p, { nom: "", adresse: "", tel: "", bp: "" }]);
  const remove = (i: number) => setList((p) => p.filter((_, idx) => idx !== i));
  const save = () => {
    setClients(list.filter((c) => c.nom));
    alert("Clients enregistrés.");
  };

  return (
    <AppShell>
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold">Clients</h1>
            <p className="text-sm text-muted-foreground">{list.length} client(s)</p>
          </div>
          <div className="flex gap-2">
            <button onClick={add} className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-accent">
              <Plus size={16} /> Client
            </button>
            <button onClick={save} className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md font-semibold hover:opacity-90">
              <Save size={16} /> Enregistrer
            </button>
          </div>
        </div>

        <div className="bg-card border rounded-lg overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="px-3 py-2 text-left">Nom</th>
                <th className="px-3 py-2 text-left">Adresse</th>
                <th className="px-3 py-2 text-left">Téléphone</th>
                <th className="px-3 py-2 text-left">B. Postale</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {list.map((c, i) => (
                <tr key={i} className="border-t">
                  <td className="px-2 py-1"><input className="w-full bg-transparent px-1 py-1 font-medium" value={c.nom} onChange={(e) => update(i, { nom: e.target.value })} /></td>
                  <td className="px-2 py-1"><input className="w-full bg-transparent px-1 py-1" value={c.adresse} onChange={(e) => update(i, { adresse: e.target.value })} /></td>
                  <td className="px-2 py-1"><input className="w-full bg-transparent px-1 py-1" value={c.tel} onChange={(e) => update(i, { tel: e.target.value })} /></td>
                  <td className="px-2 py-1"><input className="w-full bg-transparent px-1 py-1" value={c.bp} onChange={(e) => update(i, { bp: e.target.value })} /></td>
                  <td className="text-center">
                    <button onClick={() => remove(i)} className="text-destructive hover:opacity-70"><Trash2 size={14} /></button>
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
