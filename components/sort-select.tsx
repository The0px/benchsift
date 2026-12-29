import { CatalogSelect } from "@/components/catalog-select";
import { labelColon } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

/**
 * Le tri d'un tableau sous `lg`, où les lignes sont des cartes sans en-tête à
 * cliquer. Choisir une colonne la trie dans son sens par défaut, le meilleur d'abord.
 */
export function SortSelect<T extends string>({ value, onChange, options }: {
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ key: T; label: string }>;
}) {
  const { t, lang } = useI18n();
  const label = t.benchmarkUi.sortBy;
  return (
    <CatalogSelect
      value={value}
      onChange={onChange}
      label={label}
      className="lg:hidden"
      options={options.map((option) => ({ value: option.key, label: `${label}${labelColon(lang)}${option.label}` }))}
    />
  );
}
