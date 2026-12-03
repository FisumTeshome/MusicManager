import { useEffect, useRef, useState } from "react";
import { FLAVOUR_META, getCurrentTrack } from "@music-manager/shared";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { extractDominantColor } from "../lib/color";
import { cn, formatDuration } from "../lib/utils";
import { useAudioEngine } from "../player/AudioController";
import { usePlayerStore } from "../player/playerStore";
import { CoverArt } from "./CoverArt";
import { EqualizerBars, FlavourBadge } from "./FlavourBadge";
import { Slider } from "./ui/primitives";

function AudioVisualizer({ active, accent }: { active: boolean; accent: string }) {
  const { getAnalyser } = useAudioEngine();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const bars = 24;
    let analyser: AnalyserNode | null = null;
    let dataArray: Uint8Array<ArrayBuffer> | null = null;

    if (active) {
      analyser = getAnalyser();
      if (analyser) {
        dataArray = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }
    }

    const draw = (time: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = (canvas.width - (bars - 1) * 4) / bars;

      if (analyser && dataArray && active) {
        analyser.getByteFrequencyData(dataArray);
      }

      for (let i = 0; i < bars; i += 1) {
        let ratio = 0.12;
        if (active) {
          const fftVal = dataArray?.[i % dataArray.length] ?? 0;
          ratio =
            fftVal > 5
              ? Math.max(0.14, fftVal / 255)
              : 0.2 + 0.55 * Math.abs(Math.sin(time / 240 + i * 0.45));
        }
        const h = Math.max(4, ratio * canvas.height);
        const x = i * (barWidth + 4);
        const y = canvas.height - h;
        ctx.fillStyle = accent;
        ctx.globalAlpha = active ? 0.85 : 0.25;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, h, 4);
        ctx.fill();
      }
      if (active) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, accent, getAnalyser]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={48}
      className="h-12 w-full max-w-xs opacity-90"
      aria-label="Audio frequency visualizer"
    />
  );
}

export function NowPlayingModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { seekTo } = useAudioEngine();
  const player = usePlayerStore((s) => s.player);
  const actions = usePlayerStore((s) => s.actions);
  const currentTrack = getCurrentTrack(player);
  const fallbackColor = currentTrack?.flavour
    ? FLAVOUR_META[currentTrack.flavour].color
    : "#1ED760";

  const [dominantColor, setDominantColor] = useState(fallbackColor);
  const [draggingPos, setDraggingPos] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void extractDominantColor(currentTrack?.coverUrl, fallbackColor).then((color) => {
      if (active) setDominantColor(color);
    });
    return () => {
      active = false;
    };
  }, [currentTrack?.coverUrl, fallbackColor]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const maxDuration = player.duration || currentTrack?.durationSec || 0;
  const effectivePosition = draggingPos ?? player.position;

  return (
    <AnimatePresence>
      {open && currentTrack && (
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          role="dialog"
          aria-modal="true"
          aria-label="Now Playing"
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto text-white"
          style={{
            backgroundColor: "#09090b",
            backgroundImage: `linear-gradient(165deg, ${dominantColor}55 0%, #0d0d12 55%, #09090b 100%)`,
          }}
        >
          <div className="flex items-center justify-between px-6 py-4 backdrop-blur-md">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Now Playing"
              className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-medium hover:bg-white/20"
            >
              <ChevronDown className="h-4 w-4" /> Collapse
            </button>
            <span className="text-xs font-semibold uppercase tracking-widest text-white/70">
              Playing from {player.context.type}
            </span>
            <div className="w-24" />
          </div>

          <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-10 px-6 py-6 lg:grid-cols-12 items-center">
            {/* Artwork + Controls */}
            <div className="lg:col-span-7 flex flex-col items-center text-center">
              <motion.div
                key={currentTrack.id}
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="relative mb-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] rounded-2xl overflow-hidden"
              >
                <CoverArt
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  flavour={currentTrack.flavour}
                  className="h-64 w-64 sm:h-80 sm:w-80"
                  rounded="rounded-2xl"
                />
              </motion.div>

              <div className="mb-3 flex items-center justify-center gap-2">
                {currentTrack.flavour && <FlavourBadge flavour={currentTrack.flavour} />}
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {currentTrack.title}
              </h2>
              <p className="mt-1 text-base text-white/75">{currentTrack.artist}</p>

              <div className="mt-4">
                <AudioVisualizer active={player.isPlaying} accent={dominantColor} />
              </div>

              {/* Seek */}
              <div className="mt-4 flex w-full max-w-md items-center gap-3">
                <span className="w-10 text-right text-xs tabular-nums text-white/70">
                  {formatDuration(effectivePosition)}
                </span>
                <Slider
                  value={effectivePosition}
                  max={maxDuration || 1}
                  step={0.25}
                  onValueChange={setDraggingPos}
                  onValueCommit={(v) => {
                    setDraggingPos(null);
                    seekTo(v);
                  }}
                  ariaLabel="Seek position"
                />
                <span className="w-10 text-xs tabular-nums text-white/70">
                  {formatDuration(maxDuration)}
                </span>
              </div>

              {/* Transport */}
              <div className="mt-5 flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => actions.toggleShuffle()}
                  aria-label="Toggle shuffle"
                  className={cn(
                    "p-2 rounded-full transition-colors",
                    player.shuffle ? "text-[#1ED760]" : "text-white/70 hover:text-white",
                  )}
                >
                  <Shuffle className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (player.position > 3) seekTo(0);
                    actions.previous();
                  }}
                  aria-label="Previous track"
                  className="p-2 text-white hover:scale-110 transition-transform"
                >
                  <SkipBack className="h-7 w-7 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => actions.togglePlay()}
                  aria-label={player.isPlaying ? "Pause" : "Play"}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-xl hover:scale-105 active:scale-95 transition-transform"
                >
                  {player.status === "loading" && player.isPlaying ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : player.isPlaying ? (
                    <Pause className="h-6 w-6 fill-current" />
                  ) : (
                    <Play className="h-6 w-6 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => actions.next()}
                  aria-label="Next track"
                  className="p-2 text-white hover:scale-110 transition-transform"
                >
                  <SkipForward className="h-7 w-7 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => actions.cycleRepeat()}
                  aria-label={`Repeat: ${player.repeat}`}
                  className={cn(
                    "p-2 rounded-full transition-colors",
                    player.repeat !== "off" ? "text-[#1ED760]" : "text-white/70 hover:text-white",
                  )}
                >
                  {player.repeat === "one" ? (
                    <Repeat1 className="h-5 w-5" />
                  ) : (
                    <Repeat className="h-5 w-5" />
                  )}
                </button>
              </div>

              {/* Volume */}
              <div className="mt-6 flex w-full max-w-xs items-center gap-3">
                <button
                  type="button"
                  onClick={() => actions.toggleMute()}
                  aria-label={player.muted ? "Unmute" : "Mute"}
                  className="text-white/75 hover:text-white"
                >
                  {player.muted || player.volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <Slider
                  value={player.muted ? 0 : player.volume}
                  max={1}
                  step={0.02}
                  onValueChange={(v) => actions.setVolume(v)}
                  ariaLabel="Volume"
                />
              </div>
            </div>

            {/* Active Context Queue */}
            <div className="lg:col-span-5 flex flex-col rounded-2xl border border-white/10 bg-black/35 p-5 backdrop-blur-md max-h-[540px]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white/80">
                  Context Queue ({player.queue.length})
                </h3>
                <span className="text-xs text-white/60">
                  {player.shuffle ? "Shuffled" : "Original order"}
                </span>
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto pr-1">
                {player.queue.map((track, idx) => {
                  const active = idx === player.currentIndex;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => actions.playTrack(player.context, player.originalOrder, track.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                        active ? "bg-white/15" : "hover:bg-white/10",
                      )}
                    >
                      <div className="w-5 text-center text-xs text-white/60">
                        {active ? <EqualizerBars active={player.isPlaying} /> : idx + 1}
                      </div>
                      <CoverArt
                        src={track.coverUrl}
                        alt={track.title}
                        flavour={track.flavour}
                        className="h-9 w-9"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate text-sm font-medium",
                            active ? "text-[#1ED760]" : "text-white",
                          )}
                        >
                          {track.title}
                        </p>
                        <p className="truncate text-xs text-white/60">{track.artist}</p>
                      </div>
                      <span className="text-xs tabular-nums text-white/60">
                        {formatDuration(track.durationSec)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
