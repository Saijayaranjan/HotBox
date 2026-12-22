import { cn } from "~/lib/utils";

/** Clockwise around the square, with the middle left dark. */
const ORDER = [0, 1, 2, 7, null, 3, 6, 5, 4];

/** A light that runs around a ring of pixels while an agent works. */
export function PixelSpinner({ className }: { readonly className?: string }) {
  return (
    <span aria-hidden data-pixel-spinner className={cn("shrink-0", className)}>
      {ORDER.map((step) => (
        <span
          key={step ?? "middle"}
          style={
            step === null ? { visibility: "hidden" } : { animationDelay: `${step * 110 - 880}ms` }
          }
        />
      ))}
    </span>
  );
}
