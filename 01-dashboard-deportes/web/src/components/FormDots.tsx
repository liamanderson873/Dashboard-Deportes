import { es } from "@/lib/es";
import { formAriaLabel, type Result } from "@/lib/standings";

// Colour plus height: a win is tall, a draw medium, a loss short, so the
// result does not depend on colour alone.
const BAR: Record<Result, string> = {
  W: "h-5 bg-win",
  D: "h-3.5 bg-draw",
  L: "h-2 bg-loss",
};

/** Last results as thin bars; each one is labelled Victoria, Empate or Derrota. */
export function FormDots({ form }: { form: Result[] }) {
  return (
    <span
      role="group"
      aria-label={formAriaLabel(form)}
      className="inline-flex h-5 items-end gap-[3px]"
    >
      {form.map((r, i) => (
        <span
          key={i}
          role="img"
          aria-label={es.form.bars[r]}
          className={`w-[6px] rounded-[1px] ${BAR[r]}`}
        />
      ))}
    </span>
  );
}
