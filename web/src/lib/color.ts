/**
 * Extracts an ambient dominant RGB hex color from cover artwork via an offscreen canvas.
 * Gracefully falls back to the provided flavour/accent hex when CORS or SVG constraints apply.
 */
export async function extractDominantColor(
  imageUrl: string | null | undefined,
  fallbackHex = "#1ED760",
): Promise<string> {
  if (!imageUrl || typeof window === "undefined") return fallbackHex;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timeout = window.setTimeout(() => resolve(fallbackHex), 1500);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(fallbackHex);
          return;
        }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3] ?? 0;
          if (alpha < 128) continue;
          const cr = data[i] ?? 0;
          const cg = data[i + 1] ?? 0;
          const cb = data[i + 2] ?? 0;
          // Skip near-black and near-white extremes for richer gradients
          if (cr + cg + cb < 45 || cr + cg + cb > 720) continue;
          r += cr;
          g += cg;
          b += cb;
          count += 1;
        }
        if (count === 0) {
          resolve(fallbackHex);
          return;
        }
        const toHex = (n: number) =>
          Math.min(255, Math.max(0, Math.round(n / count)))
            .toString(16)
            .padStart(2, "0");
        resolve(`#${toHex(r)}${toHex(g)}${toHex(b)}`);
      } catch {
        resolve(fallbackHex);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(fallbackHex);
    };

    img.src = imageUrl;
  });
}
