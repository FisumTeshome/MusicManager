import { FLAVOUR_META, type Flavour } from "@music-manager/shared";
import { Music } from "lucide-react";
import { cn } from "../lib/utils";
import { FlavourIcon } from "./FlavourBadge";

export function CoverArt({
  src,
  alt,
  flavour,
  className = "h-12 w-12",
  rounded = "rounded-lg",
}: {
  src: string | null | undefined;
  alt: string;
  flavour?: Flavour;
  className?: string;
  rounded?: string;
}) {
  const meta = flavour ? FLAVOUR_META[flavour] : null;
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className={cn("object-cover shrink-0 bg-surface-elevated", rounded, className)}
      />
    );
  }
  return (
    <div
      className={cn(
        "flex items-center justify-center shrink-0 text-white/90",
        rounded,
        className,
      )}
      style={{
        background: meta
          ? `linear-gradient(135deg, ${meta.gradientFrom}, ${meta.gradientTo})`
          : "linear-gradient(135deg, #27272f, #121216)",
      }}
      aria-label={alt}
    >
      {flavour ? <FlavourIcon flavour={flavour} className="h-1/2 w-1/2" /> : <Music className="h-1/2 w-1/2" />}
    </div>
  );
}
