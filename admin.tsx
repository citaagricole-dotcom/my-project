import {
  formatFCFA,
  getParams,
  type Ferme,
  type DocFerme,
  type VenteFerme,
  type AchatFerme,
  type PaiementOuvrierFerme,
  type MaterielFerme,
  type RapportGerance,
} from "./store";
import logoAsset from "@/assets/cita_logo_new.png.asset.json";

const esc = (s: any) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function shell(title: string, body: string) {
  const p = getParams();
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
 *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:24px;font-size:13px}
 h1{margin:0;font-size:20px;color:#047857} h2{margin:18px 0 8px;color:#065f46;font-size:15px;border-bottom:2px solid #047857;padding-bottom:4px}
 h3{margin:14px 0 6px;font-size:13px}
 .hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #047857;padding-bottom:12px;margin-bottom:16px;gap:16px}
 .hd img{height:60px}
 .ent{font-weight:bold;font-size:16px;color:#047857}
 .muted{color:#666;font-size:11px}
 table{width:100%;border-collapse:collapse;margin:6px 0 12px}
 th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:left;font-size:12px;vertical-align:top}
 th{background:#ecfdf5;color:#065f46;font-weight:700}
 .r{text-align:right} .c{text-align:center}
 .tot{font-weight:bold;background:#f0fdf4}
 .badge{display:inline-block;padding:2px 6px;border-radius:3px;background:#ecfdf5;color:#065f46;font-size:10px;font-weight:bold}
 .sig{margin-top:40px;display:flex;justify-content:space-between;gap:40px}
 .sig div{flex:1;border-top:1px solid #333;padding-top:6px;text-align:center;font-size:12px}
 .notes{background:#fffbeb;border-left:3px solid #f59e0b;padding:6px 10px;font-size:12px;margin:8px 0}
 .toolbar{position:sticky;top:0;left:0;right:0;z-index:1000;background:#047857;color:#fff;padding:10px 16px;margin:-24px -24px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;box-shadow:0 2px 6px rgba(0,0,0,.15)}
 .toolbar .title{font-weight:bold;font-size:14px}
 .toolbar button{background:#fff;color:#047857;border:0;padding:8px 16px;border-radius:4px;font-weight:bold;cursor:pointer;font-size:13px}
 .toolbar button:hover{background:#ecfdf5}
 .toolbar button.secondary{background:transparent;color:#fff;border:1px solid #fff}
 .toolbar button.secondary:hover{background:rgba(255,255,255,.1)}
 .preview-note{background:#fef3c7;border:1px dashed #f59e0b;color:#92400e;padding:8px 12px;border-radius:4px;margin-bottom:16px;font-size:12px}
 @media print{body{margin:10mm} .toolbar,.preview-note{display:none !important}}
</style></head><body>
<div class="toolbar">
  <span class="title">Aperçu avant impression — ${esc(title)}</span>
  <span>
    <button class="secondary" onclick="window.close()">Fermer</button>
    <button onclick="window.print()">Imprimer</button>
  </span>
</div>
<div class="preview-note">Vérifiez le document ci-dessous, puis cliquez sur « Imprimer ».</div>
<div class="hd">
  <div>
    <div class="ent">${esc(p.entreprise)}</div>
    <div class="muted">${esc(p.metier)}</div>
    <div class="muted">${esc(p.adresse)} · Tél: ${esc(p.telephone)}${p.email ? " · " + esc(p.email) : ""}</div>
  </div>
  <img src="${logoAsset.url}" alt="logo"/>
</div>
<h1>${esc(title)}</h1>
${body}
</body></html>`;
}

function open(html: string) {
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return alert("Activez les pop-ups pour imprimer");
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function printDoc(ferme: Ferme, d: DocFerme) {
  const rows = d.lignes
    .map(
      (l, i) =>
        `<tr><td class="c">${i + 1}</td><td>${esc(l.designation)}</td><td class="r">${l.qte}</td><td class="r">${formatFCFA(
          l.prix,
        )}</td><td class="r">${formatFCFA(l.qte * l.prix)}</td></tr>`,
    )
    .join("");
  const body = `
    <div style="display:flex;justify-content:space-between;margin-bottom:8px">
      <div><b>Client :</b> ${esc(d.client)}<br/><span class="muted">${esc(d.adresse)}</span></div>
      <div><b>N°:</b> ${d.type}-${String(d.numero).padStart(4, "0")}<br/><b>Date :</b> ${esc(d.date)}<br/><b>Ferme :</b> ${esc(ferme.nom)}</div>
    </div>
    <p><b>Objet :</b> ${esc(d.objet)}</p>
    <table><thead><tr><th class="c">#</th><th>Désignation</th><th class="r">Qté</th><th class="r">P.U.</th><th class="r">Total</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr class="tot"><td colspan="4" class="r">TOTAL ${d.type === "DEVIS" ? "DEVIS" : "À PAYER"}</td><td class="r">${formatFCFA(d.total)}</td></tr></tfoot></table>
    ${d.notes ? `<div class="notes"><b>Notes :</b> ${esc(d.notes)}</div>` : ""}
    <div class="sig"><div>Le client</div><div>Le responsable</div></div>`;
  open(shell(`${d.type} N°${String(d.numero).padStart(4, "0")}`, body));
}

export function printVente(ferme: Ferme, v: VenteFerme) {
  const total = v.qte * v.prixUnit;
  const body = `
    <div style="display:flex;justify-content:space-between;margin-bottom:8px">
      <div><b>Client :</b> ${esc(v.client)}</div>
      <div><b>N°:</b> V-${String(v.numero).padStart(4, "0")}<br/><b>Date :</b> ${esc(v.date)}<br/><b>Ferme :</b> ${esc(ferme.nom)}</div>
    </div>
    <table><thead><tr><th>Désignation</th><th class="r">Qté</th><th class="r">P.U.</th><th class="r">Total</th></tr></thead>
    <tbody><tr><td>${esc(v.designation)}</td><td class="r">${v.qte}</td><td class="r">${formatFCFA(v.prixUnit)}</td><td class="r">${formatFCFA(total)}</td></tr></tbody>
    <tfoot><tr class="tot"><td colspan="3" class="r">TOTAL</td><td class="r">${formatFCFA(total)}</td></tr></tfoot></table>
    <p><b>Mode de paiement :</b> ${esc(v.paiement)}</p>
    ${v.notes ? `<div class="notes">${esc(v.notes)}</div>` : ""}
    <div class="sig"><div>Le client</div><div>Le vendeur</div></div>`;
  open(shell(`Reçu de vente N°${String(v.numero).padStart(4, "0")}`, body));
}

export function printAchat(ferme: Ferme, a: AchatFerme) {
  const total = a.qte * a.prixUnit;
  const body = `
    <p><b>Ferme :</b> ${esc(ferme.nom)} · <b>Date :</b> ${esc(a.date)}</p>
    <p><b>Fournisseur :</b> ${esc(a.fournisseur)}</p>
    <table><thead><tr><th>Désignation</th><th class="r">Qté</th><th class="r">P.U.</th><th class="r">Total</th></tr></thead>
    <tbody><tr><td>${esc(a.designation)}</td><td class="r">${a.qte}</td><td class="r">${formatFCFA(a.prixUnit)}</td><td class="r">${formatFCFA(total)}</td></tr></tbody>
    <tfoot><tr class="tot"><td colspan="3" class="r">TOTAL</td><td class="r">${formatFCFA(total)}</td></tr></tfoot></table>
    ${a.notes ? `<div class="notes">${esc(a.notes)}</div>` : ""}
    <div class="sig"><div>Le fournisseur</div><div>L'acheteur</div></div>`;
  open(shell("Bon d'achat", body));
}

export function printPaiement(ferme: Ferme, p: PaiementOuvrierFerme) {
  const body = `
    <p><b>Ferme :</b> ${esc(ferme.nom)}</p>
    <table>
      <tr><th>Date</th><td>${esc(p.date)}</td></tr>
      <tr><th>Ouvrier</th><td>${esc(p.ouvrier)}</td></tr>
      <tr><th>Type</th><td><span class="badge">${esc(p.type)}</span></td></tr>
      <tr><th>Montant</th><td><b>${formatFCFA(p.montant)}</b></td></tr>
      ${p.notes ? `<tr><th>Notes</th><td>${esc(p.notes)}</td></tr>` : ""}
    </table>
    <p style="margin-top:20px">Je soussigné(e), <b>${esc(p.ouvrier)}</b>, reconnais avoir reçu la somme de <b>${formatFCFA(p.montant)}</b> au titre de ${esc(p.type.toLowerCase())}.</p>
    <div class="sig"><div>L'ouvrier</div><div>Le responsable</div></div>`;
  open(shell("Reçu de paiement", body));
}

export function printMateriel(ferme: Ferme, m: MaterielFerme) {
  const body = `
    <p><b>Ferme :</b> ${esc(ferme.nom)}</p>
    <table>
      <tr><th>Nom</th><td>${esc(m.nom)}</td></tr>
      <tr><th>Catégorie</th><td>${esc(m.categorie)}</td></tr>
      <tr><th>État</th><td><span class="badge">${esc(m.etat)}</span></td></tr>
      <tr><th>Quantité</th><td>${m.quantite}</td></tr>
      <tr><th>Date d'acquisition</th><td>${esc(m.dateAcquisition)}</td></tr>
      <tr><th>Valeur</th><td>${formatFCFA(m.valeur)}</td></tr>
      ${m.notes ? `<tr><th>Notes</th><td>${esc(m.notes)}</td></tr>` : ""}
    </table>`;
  open(shell("Fiche matériel", body));
}

export function printRapport(ferme: Ferme, r: RapportGerance) {
  const body = `
    <p><b>Ferme :</b> ${esc(ferme.nom)} · <b>Date :</b> ${esc(r.date)} · <b>Auteur :</b> ${esc(r.auteur)}</p>
    <h2>${esc(r.titre)}</h2>
    <div style="white-space:pre-wrap;line-height:1.6">${esc(r.contenu)}</div>
    <div class="sig"><div>L'auteur</div><div>Le propriétaire</div></div>`;
  open(shell("Rapport de gérance", body));
}

export function printFermeComplete(f: Ferme) {
  const ouvriers = f.ouvriers ?? [];
  const paiements = f.paiements ?? [];
  const docs = f.documents ?? [];
  const materiels = f.materiels ?? [];
  const achats = f.achats ?? [];
  const ventes = f.ventes ?? [];
  const rapports = f.rapports ?? [];

  const totalRecoltes = f.recoltes.reduce((s, r) => s + r.quantite * r.prixUnit, 0);
  const totalVentes = ventes.reduce((s, v) => s + v.qte * v.prixUnit, 0);
  const totalAchats = achats.reduce((s, a) => s + a.qte * a.prixUnit, 0);
  const totalDepenses = f.depenses.reduce((s, d) => s + d.montant, 0);
  const totalPaiements = paiements.reduce((s, p) => s + p.montant, 0);
  const totalCharges = totalAchats + totalDepenses + totalPaiements;
  const totalRevenus = totalRecoltes + totalVentes;
  const bilan = totalRevenus - totalCharges;
  const valeurMateriels = materiels.reduce((s, m) => s + m.valeur * m.quantite, 0);

  const sec = (title: string, html: string, count: number) =>
    count === 0 ? "" : `<h2>${esc(title)} <span class="muted">(${count})</span></h2>${html}`;

  const tableRows = <T,>(items: T[], cols: { h: string; v: (x: T) => string; r?: boolean }[]) => {
    const head = `<tr>${cols.map((c) => `<th class="${c.r ? "r" : ""}">${esc(c.h)}</th>`).join("")}</tr>`;
    const body = items
      .map((it) => `<tr>${cols.map((c) => `<td class="${c.r ? "r" : ""}">${c.v(it)}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
  };

  const body = `
    <h2>Informations générales</h2>
    <table>
      <tr><th>Nom</th><td>${esc(f.nom)}</td><th>N°</th><td>F-${String(f.numero).padStart(3, "0")}</td></tr>
      <tr><th>Propriétaire</th><td>${esc(f.proprietaire)}</td><th>Type</th><td>${esc(f.type)}</td></tr>
      <tr><th>Localisation</th><td>${esc(f.localisation)}</td><th>Superficie</th><td>${f.superficie} ha</td></tr>
      <tr><th>Date de création</th><td colspan="3">${esc(f.dateCreation)}</td></tr>
      ${f.notes ? `<tr><th>Notes</th><td colspan="3">${esc(f.notes)}</td></tr>` : ""}
    </table>

    <h2>Bilan financier</h2>
    <table>
      <tr><th>Revenus récoltes</th><td class="r">${formatFCFA(totalRecoltes)}</td></tr>
      <tr><th>Revenus ventes</th><td class="r">${formatFCFA(totalVentes)}</td></tr>
      <tr><th>Total revenus</th><td class="r tot">${formatFCFA(totalRevenus)}</td></tr>
      <tr><th>Dépenses</th><td class="r">${formatFCFA(totalDepenses)}</td></tr>
      <tr><th>Achats</th><td class="r">${formatFCFA(totalAchats)}</td></tr>
      <tr><th>Salaires &amp; paiements</th><td class="r">${formatFCFA(totalPaiements)}</td></tr>
      <tr><th>Total charges</th><td class="r tot">${formatFCFA(totalCharges)}</td></tr>
      <tr><th>BILAN</th><td class="r tot" style="color:${bilan >= 0 ? "#047857" : "#b91c1c"}">${formatFCFA(bilan)}</td></tr>
      <tr><th>Valeur du matériel</th><td class="r">${formatFCFA(valeurMateriels)}</td></tr>
    </table>

    ${sec(
      "Parcelles",
      tableRows(f.parcelles, [
        { h: "Nom", v: (p) => esc(p.nom) },
        { h: "Culture", v: (p) => esc(p.culture + (p.variete ? ` (${p.variete})` : "")) },
        { h: "Surface (ha)", v: (p) => String(p.superficie), r: true },
        { h: "Statut", v: (p) => esc(p.statut) },
        { h: "Semis", v: (p) => esc(p.dateSemis) },
        { h: "Récolte prév.", v: (p) => esc(p.dateRecoltePrev) },
      ]),
      f.parcelles.length,
    )}

    ${sec(
      "Animaux",
      tableRows(f.animaux, [
        { h: "Espèce", v: (a) => esc(a.espece) },
        { h: "Race", v: (a) => esc(a.race) },
        { h: "Nombre", v: (a) => String(a.nombre), r: true },
        { h: "Âge", v: (a) => esc(a.age) },
        { h: "Santé", v: (a) => esc(a.sante) },
      ]),
      f.animaux.length,
    )}

    ${sec(
      "Ouvriers",
      tableRows(ouvriers, [
        { h: "Nom", v: (o) => esc(`${o.prenom} ${o.nom}`) },
        { h: "Rôle", v: (o) => esc(o.role) },
        { h: "Téléphone", v: (o) => esc(o.telephone) },
        { h: "Salaire", v: (o) => formatFCFA(o.salaireBase), r: true },
        { h: "Embauche", v: (o) => esc(o.dateEmbauche) },
        { h: "Statut", v: (o) => (o.actif ? "Actif" : "Inactif") },
      ]),
      ouvriers.length,
    )}

    ${sec(
      "Paiements ouvriers",
      tableRows(paiements, [
        { h: "Date", v: (p) => esc(p.date) },
        { h: "Ouvrier", v: (p) => esc(p.ouvrier) },
        { h: "Type", v: (p) => esc(p.type) },
        { h: "Montant", v: (p) => formatFCFA(p.montant), r: true },
      ]) +
        `<p class="r"><b>Total : ${formatFCFA(totalPaiements)}</b></p>`,
      paiements.length,
    )}

    ${sec(
      "Devis &amp; Factures",
      tableRows(docs, [
        { h: "N°", v: (d) => `${d.type}-${String(d.numero).padStart(4, "0")}` },
        { h: "Date", v: (d) => esc(d.date) },
        { h: "Client", v: (d) => esc(d.client) },
        { h: "Objet", v: (d) => esc(d.objet) },
        { h: "Total", v: (d) => formatFCFA(d.total), r: true },
      ]),
      docs.length,
    )}

    ${sec(
      "Matériels",
      tableRows(materiels, [
        { h: "Nom", v: (m) => esc(m.nom) },
        { h: "Catégorie", v: (m) => esc(m.categorie) },
        { h: "État", v: (m) => esc(m.etat) },
        { h: "Qté", v: (m) => String(m.quantite), r: true },
        { h: "Valeur", v: (m) => formatFCFA(m.valeur), r: true },
      ]),
      materiels.length,
    )}

    ${sec(
      "Achats",
      tableRows(achats, [
        { h: "Date", v: (a) => esc(a.date) },
        { h: "Fournisseur", v: (a) => esc(a.fournisseur) },
        { h: "Désignation", v: (a) => esc(a.designation) },
        { h: "Qté", v: (a) => String(a.qte), r: true },
        { h: "Total", v: (a) => formatFCFA(a.qte * a.prixUnit), r: true },
      ]) + `<p class="r"><b>Total achats : ${formatFCFA(totalAchats)}</b></p>`,
      achats.length,
    )}

    ${sec(
      "Ventes",
      tableRows(ventes, [
        { h: "N°", v: (v) => `V-${String(v.numero).padStart(4, "0")}` },
        { h: "Date", v: (v) => esc(v.date) },
        { h: "Client", v: (v) => esc(v.client) },
        { h: "Désignation", v: (v) => esc(v.designation) },
        { h: "Qté", v: (v) => String(v.qte), r: true },
        { h: "Total", v: (v) => formatFCFA(v.qte * v.prixUnit), r: true },
      ]) + `<p class="r"><b>Total ventes : ${formatFCFA(totalVentes)}</b></p>`,
      ventes.length,
    )}

    ${sec(
      "Récoltes",
      tableRows(f.recoltes, [
        { h: "Date", v: (r) => esc(r.date) },
        { h: "Culture", v: (r) => esc(r.culture) },
        { h: "Parcelle", v: (r) => esc(r.parcelle) },
        { h: "Qté (kg)", v: (r) => String(r.quantite), r: true },
        { h: "Total", v: (r) => formatFCFA(r.quantite * r.prixUnit), r: true },
      ]) + `<p class="r"><b>Total récoltes : ${formatFCFA(totalRecoltes)}</b></p>`,
      f.recoltes.length,
    )}

    ${sec(
      "Dépenses",
      tableRows(f.depenses, [
        { h: "Date", v: (d) => esc(d.date) },
        { h: "Libellé", v: (d) => esc(d.libelle) },
        { h: "Catégorie", v: (d) => esc(d.categorie) },
        { h: "Montant", v: (d) => formatFCFA(d.montant), r: true },
      ]) + `<p class="r"><b>Total dépenses : ${formatFCFA(totalDepenses)}</b></p>`,
      f.depenses.length,
    )}

    ${sec(
      "Tâches",
      tableRows(f.taches, [
        { h: "Statut", v: (t) => (t.fait ? "✓ Fait" : "À faire") },
        { h: "Libellé", v: (t) => esc(t.libelle) },
        { h: "Type", v: (t) => esc(t.type) },
        { h: "Date", v: (t) => esc(t.date) },
        { h: "Responsable", v: (t) => esc(t.responsable) },
      ]),
      f.taches.length,
    )}

    ${sec(
      "Rapports de gérance",
      rapports
        .map(
          (r) =>
            `<div style="border:1px solid #d1d5db;padding:8px;margin-bottom:8px;border-radius:4px">
              <div class="muted">${esc(r.date)} · ${esc(r.auteur)}</div>
              <div style="font-weight:bold;margin:4px 0">${esc(r.titre)}</div>
              <div style="white-space:pre-wrap">${esc(r.contenu)}</div>
            </div>`,
        )
        .join(""),
      rapports.length,
    )}

    <div class="sig"><div>Le gérant</div><div>Le propriétaire</div></div>
  `;
  open(shell(`Dossier complet — ${f.nom}`, body));
}