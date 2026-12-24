import { HONEYPOT_FIELD } from "@/lib/forms";

/**
 * Champ piège anti-spam : hors écran, ignoré par les lecteurs d'écran et la
 * navigation clavier. Un humain ne le remplit jamais ; beaucoup de robots
 * remplissent tous les champs qu'ils trouvent. Non contrôlé : la valeur est
 * relue au moment de l'envoi avec honeypotValue().
 *
 * Pas d'`id` : une page peut contenir plusieurs formulaires (contact +
 * newsletter du pied de page), le libellé englobe donc le champ.
 */
export default function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden">
      <label>
        Ne pas remplir ce champ
        <input name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
