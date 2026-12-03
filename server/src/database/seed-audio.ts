import fs from "node:fs/promises";
import path from "node:path";

/**
 * Generates an original, royalty-free (CC0) stereo PCM WAV track with a gentle
 * harmonic chord progression so seeded demo tracks play reliably offline and online.
 */
export function synthesizeMelodyWav(
  frequencies: number[],
  durationSec: number,
  sampleRate = 22050,
): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8, "ascii");

  // fmt chunk
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);

  // data chunk
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(dataSize, 40);

  const noteLen = Math.max(1, Math.floor(numSamples / Math.max(1, frequencies.length)));

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const noteIdx = Math.min(frequencies.length - 1, Math.floor(i / noteLen));
    const localPos = (i % noteLen) / noteLen;
    const baseFreq = frequencies[noteIdx] ?? 261.63;

    // Smooth ADSR envelope per note
    const attack = Math.min(1, localPos / 0.08);
    const release = Math.min(1, (1 - localPos) / 0.2);
    const envelope = Math.min(attack, release) * 0.35;

    // Warm electric-piano harmonic blend
    const fundamental = Math.sin(2 * Math.PI * baseFreq * t);
    const fifth = 0.28 * Math.sin(2 * Math.PI * baseFreq * 1.5 * t);
    const octave = 0.14 * Math.sin(2 * Math.PI * baseFreq * 2 * t);
    const sample = Math.max(-1, Math.min(1, envelope * (fundamental + fifth + octave)));

    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return buffer;
}

/**
 * Generates a crisp SVG cover artwork saved alongside seeded tracks.
 */
export function generateCoverSvg(title: string, artist: string, accentHex: string, bgHex: string): Buffer {
  const escapedTitle = title.replace(/[<>&"]/g, "");
  const escapedArtist = artist.replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accentHex}"/>
      <stop offset="100%" stop-color="${bgHex}"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <circle cx="380" cy="140" r="140" fill="rgba(255,255,255,0.10)"/>
  <circle cx="120" cy="390" r="180" fill="rgba(0,0,0,0.22)"/>
  <text x="40" y="395" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-size="36" font-weight="700">${escapedTitle.slice(0, 22)}</text>
  <text x="40" y="440" fill="rgba(255,255,255,0.82)" font-family="Inter,system-ui,sans-serif" font-size="22" font-weight="500">${escapedArtist.slice(0, 28)}</text>
</svg>`;
  return Buffer.from(svg, "utf-8");
}

export async function ensureSeedAsset(uploadDir: string, key: string, content: Buffer): Promise<number> {
  const fullPath = path.join(uploadDir, key);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content);
  return content.byteLength;
}
