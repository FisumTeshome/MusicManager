import { FLAVOUR_META, type Flavour } from "@music-manager/shared";
import { Disc3, Drum, Globe2, Sparkles, Zap } from "lucide-react";
import { cn } from "../lib/utils";

export function FlavourIcon({
  flavour,
  className = "h-4 w-4",
}: {
  flavour: Flavour;
  className?: string;
}) {
  switch (flavour) {
    case "religious_melody":
      return <Sparkles className={className} />;
    case "cultural":
      return <Drum className={className} />;
    case "abroad":
      return <Globe2 className={className} />;
    case "new_music":
      return <Zap className={className} />;
    case "oldies":
      return <Disc3 className={className} />;
  }
}

export function FlavourBadge({
  flavour,
  className,
}: {
  flavour: Flavour;
  className?: string;
}) {
  const meta = FLAVOUR_META[flavour];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border",
        className,
      )}
      style={{
        backgroundColor: `${meta.color}1a`,
        borderColor: `${meta.color}40`,
        color: meta.color,
      }}
    >
      <FlavourIcon flavour={flavour} className="h-3 w-3" />
      {meta.label}
    </span>
  );
}

export function EqualizerBars({ active }: { active: boolean }) {
  if (!active) {
    return (
      <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5" aria-hidden="true">
        <span className="w-[3px] h-1.5 rounded-full bg-accent" />
        <span className="w-[3px] h-2.5 rounded-full bg-accent" />
        <span className="w-[3px] h-1 rounded-full bg-accent" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5" aria-label="Playing">
      <span className="w-[3px] rounded-full bg-accent animate-eq1" />
      <span className="w-[3px] rounded-full bg-accent animate-eq2" />
      <span className="w-[3px] rounded-full bg-accent animate-eq3" />
    </span>
  );
}
