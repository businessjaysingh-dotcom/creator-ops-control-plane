import { taxFormNames, taxFormTypes, type TaxForm } from "@/lib/tax-forms";

export default function TaxFormSelect({ value, onChange, label, disabled }: {
  value: TaxForm; onChange: (type: TaxForm) => void; label?: string; disabled?: boolean;
}) {
  return (
    <select className="cr-input w-full" name="tax_form_type" aria-label={label} disabled={disabled}
      value={value} onChange={event => onChange(taxFormTypes.parse(event.target.value))}>
      {taxFormTypes.options.map(type => <option key={type} value={type}>{taxFormNames[type]}</option>)}
    </select>
  );
}
