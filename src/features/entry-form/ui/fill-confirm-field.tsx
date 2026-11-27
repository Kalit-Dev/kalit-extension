import { Checkbox } from "@/shared/ui/checkbox";
import { Label } from "@/shared/ui/label";
import { fillConfirmNote, type FillConfirmBlock } from "../model/fill-confirm";

const BLOCKED: Record<FillConfirmBlock, string> = {
  firmware: "Buning uchun qurilma firmware'ini 1.4.0 yoki yangisiga yangilang.",
  "shared-host": "Umumiy hostingdagi saytda tasdiqni o'chirib bo'lmaydi.",
};
const OFF_WARNING = "Parol qurilma ochiq turganda tugmasiz beriladi. Bank va asosiy pochta uchun yoqiq qoldiring.";

interface Props {
  checked: boolean;
  disabled: boolean;
  block: FillConfirmBlock | null;
  onChange: (checked: boolean) => void;
}

/** Faqat veb yozuv: autofill'da qurilma tasdig'i. */
export function FillConfirmField({ checked, disabled, block, onChange }: Props) {
  const kind = fillConfirmNote({ block, checked, disabled });
  const note = kind === null ? null : kind === "off" ? OFF_WARNING : BLOCKED[kind];
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-2">
        <Checkbox
          id="fill-confirm"
          checked={checked}
          disabled={disabled}
          aria-describedby={note ? "fill-confirm-note" : undefined}
          onCheckedChange={(c) => onChange(c === true)}
        />
        <Label htmlFor="fill-confirm">Autofill'da qurilmada tasdiq so'ralsin</Label>
      </div>
      {note && (
        <p id="fill-confirm-note" className="text-xs text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  );
}
