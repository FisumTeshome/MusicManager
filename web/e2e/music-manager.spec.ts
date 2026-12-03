import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

function createTestWavBuffer(freqHz = 330, durationSec = 2): Buffer {
  const sampleRate = 22050;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i += 1) {
    const val = Math.sin((2 * Math.PI * freqHz * i) / sampleRate) * 0.25;
    buf.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }
  return buf;
}

test("full user journey: register, upload, create album, create playlist, play, shuffle, next, verify context isolation", async ({
  page,
}) => {
  const unique = crypto.randomUUID().slice(0, 8);
  const email = `e2e-${unique}@example.com`;
  const wav1 = createTestWavBuffer(293.66, 3);
  const wav2 = createTestWavBuffer(392.0, 3);

  // 1. Register a brand-new user
  await page.goto("/register");
  await page.getByLabel(/Display Name/i).fill("E2E Listener");
  await page.getByLabel(/Email/i).fill(email);
  await page.getByLabel(/Password/i).fill("Password123!");
  await page.getByRole("button", { name: /Create Account/i }).click();
  await expect(page.getByRole("heading", { name: /E2E/i })).toBeVisible({ timeout: 15_000 });

  // 2. Upload Track 1 (with inline new album creation & required Flavour)
  await page.goto("/upload");
  await page.locator("#audio-file-input").setInputFiles({
    name: "ethio-sunrise.wav",
    mimeType: "audio/wav",
    buffer: wav1,
  });
  await expect(page.getByText(/ethio-sunrise\.wav/i)).toBeVisible({ timeout: 15_000 });
  await page.getByLabel(/Title \*/i).fill("Ethio Sunrise");
  await page.getByLabel(/Artist \*/i).fill("E2E Ensemble");
  await page.getByLabel(/Flavour \*/i).selectOption("cultural");
  await page.getByRole("button", { name: /\+ Create New Album/i }).click();
  await page.getByLabel(/New album title/i).fill("E2E Album");
  await page.getByRole("button", { name: /Publish Track/i }).click();
  await expect(page).toHaveURL(/\/library/);
  await expect(page.locator("main").getByText("Ethio Sunrise", { exact: true })).toBeVisible({ timeout: 15_000 });

  // 3. Upload Track 2 (also into E2E Album, different flavour)
  await page.goto("/upload");
  await page.locator("#audio-file-input").setInputFiles({
    name: "abroad-groove.wav",
    mimeType: "audio/wav",
    buffer: wav2,
  });
  await expect(page.getByText(/abroad-groove\.wav/i)).toBeVisible({ timeout: 15_000 });
  await page.getByLabel(/Title \*/i).fill("Abroad Groove");
  await page.getByLabel(/Artist \*/i).fill("E2E Ensemble");
  await page.getByLabel(/Flavour \*/i).selectOption("abroad");
  await page.getByRole("button", { name: /Publish Track/i }).click();
  await expect(page).toHaveURL(/\/library/);
  await expect(page.locator("main").getByText("Abroad Groove", { exact: true })).toBeVisible({ timeout: 15_000 });

  // 4. Create a Playlist from Library
  await page.getByRole("button", { name: /New Playlist/i }).click();
  await page.getByPlaceholder(/Late Night Ethio-Jazz/i).fill("Context Lock Mix");
  await page.getByRole("button", { name: /^Create Playlist$/i }).click();
  await expect(page.getByRole("heading", { name: "Context Lock Mix" })).toBeVisible({
    timeout: 15_000,
  });

  // Add both uploaded tracks to the playlist
  await page.getByRole("button", { name: /Add Songs/i }).first().click();
  const addButtons = page.getByRole("button", { name: /^Add$/i });
  await expect(addButtons.first()).toBeVisible();
  await addButtons.first().click();
  await expect(page.getByText(/Added song to playlist/i).first()).toBeVisible();
  await addButtons.first().click();
  await page.getByRole("button", { name: /Close dialog/i }).click();

  await expect(page.locator("main").getByText("Ethio Sunrise", { exact: true })).toBeVisible();
  await expect(page.locator("main").getByText("Abroad Groove", { exact: true })).toBeVisible();

  // 5. Start playback from the playlist, enable Shuffle, press Next
  await page.locator("main").getByRole("button", { name: /^Play$/i }).click();
  await expect(page.locator("footer[aria-label='Global music player']")).toContainText(
    /Ethio Sunrise|Abroad Groove/,
  );

  const shuffleBtn = page.getByRole("button", { name: /Toggle shuffle/i });
  await shuffleBtn.click();
  await expect(shuffleBtn).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: /Next track/i }).click();

  // 6. Browse away to the Album page and verify player queue NEVER leaves its started playlist context
  await page.goto("/library?tab=albums");
  await page.getByText("E2E Album").click();
  await expect(page.getByRole("heading", { name: "E2E Album" })).toBeVisible();

  // Rule 6: Song inside E2E Album must NOT highlight as now-playing because playback started in the Playlist!
  const albumTrackRow = page.locator("[data-testid^='track-row-']").first();
  await expect(albumTrackRow).toHaveAttribute("data-now-playing", "false");

  // Open Queue drawer and verify context is still playlist + shuffled with only those 2 tracks
  await page.getByRole("button", { name: /Toggle playback queue/i }).click();
  const queueAside = page.locator("aside[aria-label='Playback queue']");
  await expect(queueAside).toContainText(/Context: playlist · Shuffled/i);
  await expect(queueAside).toContainText("Queue (2)");
});

test("captures live portfolio screenshots from seeded demo account and verifies flavour filtering", async ({
  page,
}) => {
  const screenshotsDir = path.resolve(process.cwd(), "../docs/screenshots");
  fs.mkdirSync(screenshotsDir, { recursive: true });

  await page.goto("/login");
  await page.getByRole("button", { name: /Fill Demo Account Credentials/i }).click();
  await page.getByRole("button", { name: /^Sign in$/i }).click();
  await expect(page.getByText(/Explore by Flavour/i)).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(screenshotsDir, "home.png") });

  // Click Cultural flavour card -> verify real filtering in Library
  await page.getByTestId("flavour-card-cultural").click();
  await expect(page).toHaveURL(/flavour=cultural/);
  await expect(page.locator("main").getByText("Highland Krar", { exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(screenshotsDir, "library.png") });

  // Start playing and open full Now Playing modal for screenshot
  const playBtn = page.getByRole("button", { name: /(Play|Pause) Highland Krar/i }).first();
  await playBtn.click();
  await page.getByRole("button", { name: /Expand Now Playing/i }).click();
  await expect(page.getByRole("dialog", { name: /Now Playing/i })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(screenshotsDir, "now-playing.png") });
  await page.getByRole("button", { name: /Close Now Playing/i }).click();

  // Navigate to Statistics page for charts screenshot
  await page.goto("/stats");
  await expect(page.getByText(/Tracks & Plays by Flavour/i)).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(screenshotsDir, "stats.png") });
});
