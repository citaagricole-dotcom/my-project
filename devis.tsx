import { SEED_ARTICLES, SEED_CLIENTS } from "./seed";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { db, auth } from "./firebase";
import { useEffect, useRef, useState } from "react";

export type Article = { ref: string; designation: string; prix: number; qte: number };
export type Client = { nom: string; adresse: string; tel: string; bp: string };
export type User = { username: string; password: string };
export type LigneFacture = { ref: string; qte: number; designation: string; prix: number; remise: number };
export type Facture = {
  id: string;
  numero: number;
  type: "DEVIS" | "FACTURE";
  date: string;
  client: Client;
  objet: string;
  lignes: LigneFacture[];
  mainOeuvre: number;
  totalHT: number;
  totalTTC: number;
};

export type LigneCommande = { ref: string; designation: string; qte: number; prix: number };
export type StatutCommande = "EN_ATTENTE" | "VALIDEE" | "LIVREE" | "ANNULEE";
export type SensCommande = "ENTREE" | "SORTIE";
export type Commande = {
  id: string;
  numero: number;
  date: string;
  client: Client;
  lignes: LigneCommande[];
  total: number;
  statut: StatutCommande;
  notes: string;
  sens: SensCommande;
  stockApplique?: boolean;
};

export type StatutLivraison = "PREPARATION" | "EN_COURS" | "LIVREE" | "RETOUR";
export type Livraison = {
  id: string;
  numero: number;
  date: string;
  commandeId: string | null;
  client: Client;
  adresseLivraison: string;
  transporteur: string;
  lignes: LigneCommande[];
  statut: StatutLivraison;
  notes: string;
  stockApplique?: boolean;
};

export type MouvementStock = {
  id: string;
  date: string;
  type: "ENTREE" | "SORTIE";
  ref: string;
  designation: string;
  qte: number;
  motif: string;
  utilisateur: string;
};

export type LigneVente = { ref: string; designation: string; qte: number; prix: number };
export type Vente = {
  id: string;
  numero: number;
  date: string;
  client: string;
  lignes: LigneVente[];
  total: number;
  paiement: "ESPECES" | "MOBILE" | "CHEQUE" | "VIREMENT";
  utilisateur: string;
};

export type Parametres = {
  entreprise: string;
  metier: string;
  adresse: string;
  telephone: string;
  email: string;
  devise: string;
};

const DEFAULT_PARAMS: Parametres = {
  entreprise: "EXPERTISE AGRICOLE",
  metier: "INGÉNIEUR AGRICOLE",
  adresse: "Résidant à NGUEKHOKH",
  telephone: "781024392",
  email: "",
  devise: "FCFA",
};

// Liste des "collections" stockées (chacune = un document Firestore partagé par toute l'équipe CITA)
const COLLECTIONS = [
  "articles",
  "clients",
  "factures",
  "commandes",
  "livraisons",
  "mouvements",
  "ventes",
  "projets",
  "fermes",
  "params",
  "users",
] as const;
type CollName = (typeof COLLECTIONS)[number];


// ====== Cache en mémoire alimenté par Firestore ======
let currentUid: string | null = null;
const cache: Record<string, unknown> = {};
const unsubs: Array<() => void> = [];
let ready = false;
let lastStoreError: string | null = null;
const subs = new Set<() => void>();
const SHARED_WORKSPACE_ID = "cita";

function notify() {
  for (const fn of subs) fn();
}

function subscribe(fn: () => void) {
  subs.add(fn);
  return () => subs.delete(fn);
}

function docRef(name: CollName) {
  return doc(db, "workspaces", SHARED_WORKSPACE_ID, "collections", name);
}

function legacyUserDocRef(uid: string, name: CollName) {
  return doc(db, "users", uid, "collections", name);
}

function read<T>(k: string, fallback: T): T {
  return (cache[k] as T) ?? fallback;
}

function defaultValue(name: CollName) {
  if (name === "articles") return SEED_ARTICLES;
  if (name === "clients") return SEED_CLIENTS;
  if (name === "params") return DEFAULT_PARAMS;
  return [];
}

/** Écrit en cache puis pousse immédiatement vers Firestore. */
function write<T>(k: string, v: T) {
  cache[k] = v;
  notify();
  if (!currentUid) return;
  if (!(COLLECTIONS as readonly string[]).includes(k)) return;
  lastStoreError = null;
  setDoc(docRef(k as CollName), { value: v }).catch((e) => {
    lastStoreError = e instanceof Error ? e.message : String(e);
    console.error(`[store] échec écriture ${k}:`, e);
    notify();
  });
}

async function getInitialValue(uid: string, name: CollName) {
  try {
    const legacy = await getDoc(legacyUserDocRef(uid, name));
    const data = legacy.data();
    if (data && "value" in data) return data.value;
  } catch (e) {
    console.warn(`[store] migration ancienne donnée ${name} ignorée:`, e);
  }
  return defaultValue(name);
}

/** Initialise le store pour un utilisateur connecté. Hydrate puis attache les listeners temps réel. */
export async function initUserStore(uid: string): Promise<void> {
  if (currentUid === uid && ready) return;
  await cleanupUserStore();
  currentUid = uid;
  ready = false;
  lastStoreError = null;

  // Pré-remplir le cache avec des valeurs par défaut le temps de la 1re hydratation
  for (const c of COLLECTIONS) {
    cache[c] = defaultValue(c);
  }

  await new Promise<void>((resolve, reject) => {
    let remaining = COLLECTIONS.length;
    let resolved = false;
    for (const name of COLLECTIONS) {
      const unsub = onSnapshot(
        docRef(name),
        async (snap) => {
          const data = snap.data();
          if (data && "value" in data) {
            cache[name] = data.value;
          } else {
            const initial = await getInitialValue(uid, name);
            cache[name] = initial;
            setDoc(docRef(name), { value: initial }).catch((e) => {
              lastStoreError = e instanceof Error ? e.message : String(e);
              console.error(`[store] échec initialisation ${name}:`, e);
              notify();
            });
          }

          notify();
          if (!resolved) {
            remaining--;
            if (remaining === 0) {
              resolved = true;
              ready = true;
              resolve();
            }
          }
        },
        (err) => {
          lastStoreError = err instanceof Error ? err.message : String(err);
          console.error(`[store] onSnapshot ${name}:`, err);
          if (!resolved) {
            resolved = true;
            ready = false;
            reject(err);
          }
          notify();
        },
      );
      unsubs.push(unsub);
    }
  });
}

export async function cleanupUserStore() {
  for (const u of unsubs) u();
  unsubs.length = 0;
  for (const k of Object.keys(cache)) delete cache[k];
  currentUid = null;
  ready = false;
  lastStoreError = null;
  notify();
}

export function isStoreReady() {
  return ready;
}

export function getStoreError() {
  return lastStoreError;
}

/**
 * Hook qui force un re-render à chaque changement du cache (mutations locales
 * ou temps réel Firestore). Accepte un callback optionnel rejoué à chaque
 * notification — utile pour resynchroniser un useState local depuis le cache.
 */
export function useStoreSync(onChange?: () => void) {
  const [, set] = useState(0);
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  useEffect(() => {
    cbRef.current?.();
    const unsub = subscribe(() => {
      cbRef.current?.();
      set((v) => v + 1);
    });
    return () => {
      unsub();
    };
  }, []);
}

// ====== FERMES (AGRICULTURE) ======
export type Parcelle = {
  id: string;
  nom: string;
  superficie: number; // hectares
  culture: string;
  variete: string;
  dateSemis: string;
  dateRecoltePrev: string;
  rendementPrev: number; // kg
  statut: "PREPARATION" | "SEME" | "CROISSANCE" | "RECOLTE" | "REPOS";
  notes: string;
};
export type Animal = {
  id: string;
  espece: string; // Bovin, Ovin, Caprin, Volaille, Porc...
  race: string;
  nombre: number;
  age: string;
  sante: "BONNE" | "MOYENNE" | "MALADE";
  notes: string;
};
export type TacheFerme = {
  id: string;
  libelle: string;
  type: "IRRIGATION" | "FERTILISATION" | "TRAITEMENT" | "RECOLTE" | "ELEVAGE" | "ENTRETIEN" | "AUTRE";
  date: string;
  fait: boolean;
  responsable: string;
  notes: string;
};
export type Recolte = {
  id: string;
  date: string;
  culture: string;
  parcelle: string;
  quantite: number; // kg
  prixUnit: number; // FCFA / kg
  notes: string;
};
export type DepenseFerme = {
  id: string;
  date: string;
  libelle: string;
  categorie: "SEMENCES" | "ENGRAIS" | "PESTICIDES" | "MAIN_OEUVRE" | "EQUIPEMENT" | "ELEVAGE" | "EAU" | "CARBURANT" | "AUTRE";
  montant: number;
};
export type OuvrierFerme = {
  id: string;
  nom: string;
  prenom: string;
  role: string;
  telephone: string;
  salaireBase: number; // FCFA / mois
  dateEmbauche: string;
  actif: boolean;
};
export type PaiementOuvrierFerme = {
  id: string;
  date: string;
  ouvrierId: string;
  ouvrier: string;
  montant: number;
  type: "SALAIRE" | "AVANCE" | "PRIME" | "AUTRE";
  notes: string;
};
export type LigneDoc = { designation: string; qte: number; prix: number };
export type DocFerme = {
  id: string;
  numero: number;
  type: "DEVIS" | "FACTURE";
  date: string;
  client: string;
  adresse: string;
  objet: string;
  lignes: LigneDoc[];
  total: number;
  notes: string;
};
export type EtatMateriel = "NEUF" | "BON" | "USAGE" | "EN_PANNE" | "HORS_SERVICE";
export type MaterielFerme = {
  id: string;
  nom: string;
  categorie: string;
  etat: EtatMateriel;
  dateAcquisition: string;
  valeur: number;
  quantite: number;
  notes: string;
};
export type AchatFerme = {
  id: string;
  date: string;
  fournisseur: string;
  designation: string;
  qte: number;
  prixUnit: number;
  notes: string;
};
export type VenteFerme = {
  id: string;
  numero: number;
  date: string;
  client: string;
  designation: string;
  qte: number;
  prixUnit: number;
  paiement: "ESPECES" | "MOBILE" | "CHEQUE" | "VIREMENT" | "CREDIT";
  notes: string;
};
export type RapportGerance = {
  id: string;
  date: string;
  auteur: string;
  titre: string;
  contenu: string;
};
export type Ferme = {
  id: string;
  numero: number;
  nom: string;
  proprietaire: string;
  localisation: string;
  superficie: number; // hectares
  superficiePaturage?: number; // hectares dédiés au pâturage / élevage
  type: "MIXTE" | "VEGETALE" | "ANIMALE";
  dateCreation: string;
  notes: string;
  parcelles: Parcelle[];
  animaux: Animal[];
  taches: TacheFerme[];
  recoltes: Recolte[];
  depenses: DepenseFerme[];
  ouvriers?: OuvrierFerme[];
  paiements?: PaiementOuvrierFerme[];
  documents?: DocFerme[];
  materiels?: MaterielFerme[];
  achats?: AchatFerme[];
  ventes?: VenteFerme[];
  rapports?: RapportGerance[];
};

export const getFermes = () => read<Ferme[]>("fermes", []);
export const setFermes = (f: Ferme[]) => write("fermes", f);
export function saveFerme(f: Ferme) {
  const all = getFermes();
  const i = all.findIndex((x) => x.id === f.id);
  if (i >= 0) all[i] = f; else all.push(f);
  setFermes(all);
}
export function deleteFerme(id: string) {
  setFermes(getFermes().filter((f) => f.id !== id));
}
export function nextFermeNum() {
  const f = getFermes();
  return f.length ? Math.max(...f.map((x) => x.numero)) + 1 : 1;
}

export type StatutProjet = "EN_COURS" | "TERMINE" | "EN_PAUSE" | "ANNULE";
export type Ouvrier = {
  id: string;
  nom: string;
  prenom: string;
  role: string;
  tauxHoraire: number;
  telephone: string;
};
export type TempsEntry = {
  id: string;
  date: string;
  ouvrierId: string;
  ouvrier: string;
  heures: number;
  description: string;
};
export type PaiementOuvrier = {
  id: string;
  date: string;
  ouvrierId: string;
  ouvrier: string;
  montant: number;
  motif: string;
};
export type DepenseProjet = { id: string; date: string; libelle: string; categorie: string; montant: number };
export type AchatMateriel = {
  id: string;
  date: string;
  ref: string;
  designation: string;
  qte: number;
  prixUnit: number;
  fournisseur: string;
};
export type ProjetDevis = {
  type: "DEVIS" | "FACTURE";
  numero: number;
  date: string;
  objet: string;
  lignes: LigneFacture[];
  mainOeuvre: number;
  factureId?: string;
};
export type TacheProjet = {
  id: string;
  libelle: string;
  fait: boolean;
  echeance?: string;
};
export type Projet = {
  id: string;
  numero: number;
  nom: string;
  client: string;
  adresse: string;
  dateDebut: string;
  dateFin: string;
  statut: StatutProjet;
  devisMontant: number;
  mainOeuvreEstimee: number;
  notes: string;
  ouvriers: Ouvrier[];
  temps: TempsEntry[];
  paiements: PaiementOuvrier[];
  depenses: DepenseProjet[];
  achats: AchatMateriel[];
  devis?: ProjetDevis;
  taches?: TacheProjet[];
};


/** Compat : appelée par d'anciens écrans, ne fait rien (le seed est géré par Firestore). */
export function seedIfEmpty() {
  /* noop — initUserStore() s'occupe du seed initial */
}

export const getProjets = () => read<Projet[]>("projets", []);
export const setProjets = (p: Projet[]) => write("projets", p);
export function saveProjet(p: Projet) {
  const all = getProjets();
  const idx = all.findIndex((x) => x.id === p.id);
  if (idx >= 0) all[idx] = p;
  else all.push(p);
  setProjets(all);
}
export function deleteProjet(id: string) {
  setProjets(getProjets().filter((p) => p.id !== id));
}
export function nextProjetNum(): number {
  const p = getProjets();
  return p.length ? Math.max(...p.map((x) => x.numero)) + 1 : 1;
}

export const getArticles = () => read<Article[]>("articles", []);
export const setArticles = (a: Article[]) => write("articles", a);
export const getClients = () => read<Client[]>("clients", []);
export const setClients = (c: Client[]) => write("clients", c);
/** Utilisateurs CITA gérés par l'admin (rôles, fiches). Le compte Firebase Auth est créé séparément. */
export const getStaffUsers = <T = unknown>(): T[] => read<T[]>("users", []);
export const setStaffUsers = <T = unknown>(u: T[]) => write("users", u);

export const getFactures = () => read<Facture[]>("factures", []);
export const setFactures = (f: Facture[]) => write("factures", f);
export const getCommandes = () => read<Commande[]>("commandes", []);
export const setCommandes = (c: Commande[]) => write("commandes", c);
export const getLivraisons = () => read<Livraison[]>("livraisons", []);
export const setLivraisons = (l: Livraison[]) => write("livraisons", l);
export const getMouvements = () => read<MouvementStock[]>("mouvements", []);
export const setMouvements = (m: MouvementStock[]) => write("mouvements", m);
export const getVentes = () => read<Vente[]>("ventes", []);
export const setVentes = (v: Vente[]) => write("ventes", v);
export const getParams = () => read<Parametres>("params", DEFAULT_PARAMS);
export const setParams = (p: Parametres) => write("params", p);

/** Session = utilisateur Firebase courant. */
export const getSession = () => {
  const u = auth.currentUser;
  return u ? { username: u.email ?? u.uid } : null;
};
/** @deprecated Utiliser firebase auth signIn / signOut. */
export const setSession = (_s: { username: string } | null) => {};
/** @deprecated Utiliser signInWithEmailAndPassword. */
export function login(_username: string, _password: string) {
  return false;
}

export function nextNumero(): number {
  const fs = getFactures();
  return fs.length ? Math.max(...fs.map((f) => f.numero)) + 1 : 1;
}
export function nextCommandeNum(): number {
  const c = getCommandes();
  return c.length ? Math.max(...c.map((x) => x.numero)) + 1 : 1;
}
export function nextLivraisonNum(): number {
  const l = getLivraisons();
  return l.length ? Math.max(...l.map((x) => x.numero)) + 1 : 1;
}
export function nextVenteNum(): number {
  const v = getVentes();
  return v.length ? Math.max(...v.map((x) => x.numero)) + 1 : 1;
}

export function saveFacture(f: Facture) {
  const all = getFactures();
  const idx = all.findIndex((x) => x.id === f.id);
  if (idx >= 0) all[idx] = f;
  else all.push(f);
  setFactures(all);
}

export function deleteFacture(id: string) {
  setFactures(getFactures().filter((f) => f.id !== id));
}

export function saveCommande(c: Commande) {
  const all = getCommandes();
  const idx = all.findIndex((x) => x.id === c.id);
  if (idx >= 0) all[idx] = c;
  else all.push(c);
  setCommandes(all);
}
export function deleteCommande(id: string) {
  setCommandes(getCommandes().filter((c) => c.id !== id));
}

export function saveLivraison(l: Livraison) {
  const all = getLivraisons();
  const idx = all.findIndex((x) => x.id === l.id);
  if (idx >= 0) all[idx] = l;
  else all.push(l);
  setLivraisons(all);
}
export function deleteLivraison(id: string) {
  setLivraisons(getLivraisons().filter((l) => l.id !== id));
}

/** Enregistre un mouvement et met à jour la quantité du stock. */
export function appliquerMouvement(m: MouvementStock) {
  const arts = getArticles();
  const idx = arts.findIndex((a) => a.ref.toLowerCase() === m.ref.toLowerCase());
  if (idx < 0) throw new Error(`Article introuvable : ${m.ref}`);
  const delta = m.type === "ENTREE" ? m.qte : -m.qte;
  const newQte = arts[idx].qte + delta;
  if (newQte < 0) throw new Error(`Stock insuffisant pour ${arts[idx].designation} (dispo : ${arts[idx].qte})`);
  arts[idx] = { ...arts[idx], qte: newQte };
  setArticles(arts);
  const all = getMouvements();
  all.unshift(m);
  setMouvements(all);
}
export function deleteMouvement(id: string) {
  setMouvements(getMouvements().filter((m) => m.id !== id));
}

/** Applique en stock toutes les lignes d'une commande (entrée ou sortie). */
export function appliquerStockCommande(c: Commande, utilisateur: string) {
  if (c.stockApplique) throw new Error("Stock déjà appliqué pour cette commande");
  for (const l of c.lignes) {
    appliquerMouvement({
      id: crypto.randomUUID(),
      date: c.date,
      type: c.sens,
      ref: l.ref,
      designation: l.designation,
      qte: l.qte,
      motif: `Commande N°${c.numero} (${c.sens})`,
      utilisateur,
    });
  }
  saveCommande({ ...c, stockApplique: true, statut: c.sens === "SORTIE" ? "LIVREE" : "VALIDEE" });
}

/** Applique en stock une livraison (toujours SORTIE). */
export function appliquerStockLivraison(l: Livraison, utilisateur: string) {
  if (l.stockApplique) throw new Error("Stock déjà appliqué pour cette livraison");
  for (const ligne of l.lignes) {
    appliquerMouvement({
      id: crypto.randomUUID(),
      date: l.date,
      type: "SORTIE",
      ref: ligne.ref,
      designation: ligne.designation,
      qte: ligne.qte,
      motif: `Livraison N°${l.numero}`,
      utilisateur,
    });
  }
  saveLivraison({ ...l, stockApplique: true, statut: "LIVREE" });
}

export function enregistrerVente(v: Vente) {
  // décrémenter le stock
  const arts = getArticles();
  for (const l of v.lignes) {
    const idx = arts.findIndex((a) => a.ref.toLowerCase() === l.ref.toLowerCase());
    if (idx < 0) throw new Error(`Article introuvable : ${l.ref}`);
    if (arts[idx].qte < l.qte) throw new Error(`Stock insuffisant : ${arts[idx].designation}`);
    arts[idx] = { ...arts[idx], qte: arts[idx].qte - l.qte };
  }
  setArticles(arts);
  // ajouter mouvements de sortie
  const movs = getMouvements();
  for (const l of v.lignes) {
    movs.unshift({
      id: crypto.randomUUID(),
      date: v.date,
      type: "SORTIE",
      ref: l.ref,
      designation: l.designation,
      qte: l.qte,
      motif: `Vente N°${v.numero}`,
      utilisateur: v.utilisateur,
    });
  }
  setMouvements(movs);
  const all = getVentes();
  all.unshift(v);
  setVentes(all);
}
export function deleteVente(id: string) {
  setVentes(getVentes().filter((v) => v.id !== id));
}

export function formatFCFA(n: number) {
  return new Intl.NumberFormat("fr-FR").format(Math.round(n || 0)) + " FCFA";
}
