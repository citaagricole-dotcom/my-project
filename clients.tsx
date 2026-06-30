import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";

/**
 * ⚠️ EMAIL DE L'ADMINISTRATEUR CITA
 * Changez cette valeur pour l'email du compte qui doit avoir les droits admin.
 * Seul ce compte peut accéder à /admin, ajouter des utilisateurs et supprimer
 * des documents. Tous les autres comptes connectés sont des utilisateurs normaux.
 */
export const ADMIN_EMAIL = "citaagricole@gmail.com";

export type Role = "admin" | "gerant" | "chef_exploitation" | "ouvrier" | "saisonnier" | "apprenti";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrateur",
  gerant: "Gérant",
  chef_exploitation: "Chef d'exploitation",
  ouvrier: "Ouvrier agricole",
  saisonnier: "Saisonnier",
  apprenti: "Apprenti",
};

export type UserRecord = {
  id: string;
  email: string;
  nom: string;
  role: Role;
  dateCreation: string;
};

export function useCurrentUserEmail(): string | null {
  const [email, setEmail] = useState<string | null>(auth.currentUser?.email ?? null);
  useEffect(() => onAuthStateChanged(auth, (u) => setEmail(u?.email ?? null)), []);
  return email;
}

export function useIsAdmin(): boolean {
  const email = useCurrentUserEmail();
  return !!email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export function isAdminEmail(email: string | null | undefined) {
  return !!email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}
