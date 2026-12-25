'use client';

interface ChoiceFieldProps {
  label: string;
  name: string;
  value: string;
  options: readonly { value: string; label: string }[];
  /** Valeur enregistrée avant la liste fermée et non reconnue, à remplacer. */
  unknownValue: string | null;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}

/** Liste déroulante obligatoire, qui signale une ancienne valeur hors liste. */
export default function ChoiceField({ label, name, value, options, unknownValue, onChange }: ChoiceFieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={`field-${name}`} className="block text-sm font-semibold text-soga-black mb-2">
        {label}
      </label>
      <select
        id={`field-${name}`}
        name={name}
        value={value}
        onChange={onChange}
        required
        className="w-full px-4 py-3 border-2 border-admin-muted/30 rounded-lg focus:outline-none focus:border-soga-gold focus:ring-2 focus:ring-soga-gold/20 transition-all duration-200 bg-white text-soga-black"
      >
        <option value="">— Sélectionner —</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {unknownValue && (
        <p className="text-sm text-amber-700">
          Valeur actuelle non reconnue : « {unknownValue} ». Choisissez dans la liste.
        </p>
      )}
    </div>
  );
}

/** Valeur initiale d'un champ à liste fermée : vide si l'ancienne valeur n'est pas dans la liste. */
export function initialChoice(current: string, allowed: readonly string[]) {
  const known = current === '' || allowed.includes(current);
  return { value: known ? current : '', unknown: known ? null : current };
}
