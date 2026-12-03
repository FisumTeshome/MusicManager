import React, { useEffect, useState } from "react";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  FLAVOURS,
  FLAVOUR_LABELS,
  MAX_AUDIO_FILE_BYTES,
  MAX_COVER_FILE_BYTES,
  type Flavour,
} from "@music-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Music,
  Upload as UploadIcon,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CoverArt } from "../components/CoverArt";
import { Button, Input } from "../components/ui/primitives";
import { api } from "../lib/api";
import { formatDuration, formatFileSize, uploadFileWithProgress } from "../lib/utils";

interface UploadedAudioState {
  audioKey: string;
  audioUrl: string;
  fileSize: number;
  mimeType: (typeof ALLOWED_AUDIO_MIME_TYPES)[number];
  durationSec: number;
  fileName: string;
}

export function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [audioUpload, setAudioUpload] = useState<UploadedAudioState | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [extractingMeta, setExtractingMeta] = useState(false);

  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [flavour, setFlavour] = useState<Flavour | "">("");
  const [albumMode, setAlbumMode] = useState<"none" | "existing" | "new">("none");
  const [albumId, setAlbumId] = useState("");
  const [newAlbumTitle, setNewAlbumTitle] = useState("");

  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverKey, setCoverKey] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const albumsQuery = useQuery({
    queryKey: ["albums"],
    queryFn: () => api.albums.list(),
  });

  // Real-time duplicate check when title + artist are entered
  useEffect(() => {
    const t = title.trim();
    const a = artist.trim();
    if (!t || !a) {
      setDuplicateWarning(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.songs.checkDuplicate(t, a);
        if (res.duplicate && res.existing) {
          setDuplicateWarning(
            `"${res.existing.title}" by ${res.existing.artist} already exists in your library.`,
          );
        } else {
          setDuplicateWarning(null);
          setAllowDuplicate(false);
        }
      } catch {
        // Ignore transient errors during duplicate check
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [title, artist]);

  const handleAudioSelected = async (file: File | null) => {
    if (!file) return;
    setFormError(null);

    const mime = file.type || "audio/mpeg";
    if (!(ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(mime)) {
      setFormError("Unsupported audio type. Please choose MP3, M4A, WAV, or OGG.");
      return;
    }
    if (file.size > MAX_AUDIO_FILE_BYTES) {
      setFormError("Audio file exceeds the 25 MB limit.");
      return;
    }

    setUploadingAudio(true);
    setUploadProgress(0);

    try {
      // 1. Ask API for presigned upload URL
      const presigned = await api.uploads.presign({
        kind: "audio",
        fileName: file.name,
        mimeType: mime,
        fileSize: file.size,
      });

      // 2. Upload directly to storage with progress bar
      await uploadFileWithProgress(presigned.uploadUrl, file, presigned.headers, setUploadProgress);
      setUploadingAudio(false);

      // 3. Server-side magic-byte check + ID3 tag & embedded cover extraction
      setExtractingMeta(true);
      const meta = await api.uploads.extractMetadata(presigned.key, mime);

      setAudioUpload({
        audioKey: presigned.key,
        audioUrl: presigned.publicUrl,
        fileSize: meta.fileSize,
        mimeType: meta.mimeType as UploadedAudioState["mimeType"],
        durationSec: meta.durationSec,
        fileName: file.name,
      });

      // Auto-fill from ID3 tags (fallback to clean filename for title)
      const fallbackTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      if (!title.trim()) setTitle(meta.title || fallbackTitle);
      if (!artist.trim() && meta.artist) setArtist(meta.artist);
      if (meta.album && albumMode === "none") {
        const match = albumsQuery.data?.items.find(
          (a) => a.title.toLowerCase() === meta.album!.toLowerCase(),
        );
        if (match) {
          setAlbumMode("existing");
          setAlbumId(match.id);
        } else {
          setAlbumMode("new");
          setNewAlbumTitle(meta.album);
        }
      }
      if (meta.coverUrl && !coverUrl) {
        setCoverUrl(meta.coverUrl);
        setCoverKey(meta.coverKey);
      }

      toast.success("Audio uploaded & metadata extracted!");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Audio upload failed");
      setAudioUpload(null);
    } finally {
      setUploadingAudio(false);
      setExtractingMeta(false);
    }
  };

  const handleCoverSelected = async (file: File | null) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Cover must be JPEG, PNG, or WebP");
      return;
    }
    if (file.size > MAX_COVER_FILE_BYTES) {
      toast.error("Cover image must be 5 MB or smaller");
      return;
    }
    setUploadingCover(true);
    try {
      const presigned = await api.uploads.presign({
        kind: "cover",
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      });
      await uploadFileWithProgress(presigned.uploadUrl, file, presigned.headers, () => {});
      setCoverUrl(presigned.publicUrl);
      setCoverKey(presigned.key);
      toast.success("Custom cover uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cover upload failed");
    } finally {
      setUploadingCover(false);
    }
  };

  const createSong = useMutation({
    mutationFn: () =>
      api.songs.create({
        title: title.trim(),
        artist: artist.trim(),
        flavour: flavour as Flavour,
        albumId: albumMode === "existing" && albumId ? albumId : null,
        ...(albumMode === "new" && newAlbumTitle.trim()
          ? { newAlbumTitle: newAlbumTitle.trim() }
          : {}),
        durationSec: audioUpload!.durationSec,
        audioUrl: audioUpload!.audioUrl,
        audioKey: audioUpload!.audioKey,
        coverUrl,
        coverKey,
        fileSize: audioUpload!.fileSize,
        mimeType: audioUpload!.mimeType,
        allowDuplicate,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      toast.success(`"${created.title}" published to your library!`);
      navigate("/library?tab=songs");
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!audioUpload) {
      setFormError("Please upload an audio file first.");
      return;
    }
    if (!flavour) {
      setFormError("Please select a musical Flavour (required).");
      return;
    }
    if (!title.trim() || !artist.trim()) {
      setFormError("Title and artist are required.");
      return;
    }
    if (duplicateWarning && !allowDuplicate) {
      setFormError("Duplicate track detected. Confirm below if you still want to save it.");
      return;
    }
    createSong.mutate();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground">
          Upload Track
        </h1>
        <p className="mt-1 text-sm text-muted">
          Upload MP3, M4A, WAV, or OGG audio directly to storage. ID3 tags, duration, and embedded artwork are extracted automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {formError}
          </div>
        )}

        {/* Audio File Dropzone */}
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted">
            1. Audio File (MP3, M4A, WAV, OGG — max 25 MB) *
          </label>
          <label
            htmlFor="audio-file-input"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleAudioSelected(e.dataTransfer.files?.[0] ?? null);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-surface-elevated/60 px-6 py-8 text-center transition-colors hover:border-accent"
          >
            <input
              id="audio-file-input"
              type="file"
              accept=".mp3,.m4a,.wav,.ogg,audio/*"
              className="sr-only"
              onChange={(e) => void handleAudioSelected(e.target.files?.[0] ?? null)}
            />
            {uploadingAudio ? (
              <div className="w-full max-w-sm space-y-2">
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-accent" />
                <p className="text-sm font-semibold text-foreground">
                  Uploading directly to storage... {uploadProgress}%
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-hover">
                  <div
                    className="h-full bg-accent transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            ) : extractingMeta ? (
              <div className="space-y-2">
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-accent" />
                <p className="text-sm font-semibold text-foreground">
                  Validating magic bytes & reading ID3 metadata...
                </p>
              </div>
            ) : audioUpload ? (
              <div className="flex items-center gap-3 text-left">
                <CheckCircle2 className="h-8 w-8 shrink-0 text-accent" />
                <div>
                  <p className="text-sm font-bold text-foreground">{audioUpload.fileName}</p>
                  <p className="text-xs text-muted">
                    {formatFileSize(audioUpload.fileSize)} · {formatDuration(audioUpload.durationSec)} · {audioUpload.mimeType}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <UploadIcon className="mb-2 h-8 w-8 text-accent" />
                <p className="text-sm font-semibold text-foreground">
                  Click to choose an audio file or drag & drop
                </p>
                <p className="mt-1 text-xs text-muted">MP3, M4A, WAV, or OGG up to 25 MB</p>
              </>
            )}
          </label>
        </div>

        {/* Cover Art + Metadata Grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-12">
          <div className="sm:col-span-4 flex flex-col items-center gap-3">
            <CoverArt
              src={coverUrl}
              alt="Track cover preview"
              flavour={flavour || undefined}
              className="h-40 w-40 shadow-lg"
              rounded="rounded-2xl"
            />
            <label className="cursor-pointer inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-hover">
              <ImagePlus className="h-3.5 w-3.5" />
              {uploadingCover ? "Uploading..." : coverUrl ? "Change Cover" : "Custom Cover"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => void handleCoverSelected(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="sm:col-span-8 space-y-4">
            <div>
              <label htmlFor="upload-title" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                Title *
              </label>
              <Input
                id="upload-title"
                placeholder="Song title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="upload-artist" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                Artist *
              </label>
              <Input
                id="upload-artist"
                placeholder="Artist name"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="upload-flavour" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                Flavour *
              </label>
              <select
                id="upload-flavour"
                value={flavour}
                onChange={(e) => setFlavour(e.target.value as Flavour | "")}
                required
                className="flex h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <option value="">Select a Flavour (required)...</option>
                {FLAVOURS.map((f) => (
                  <option key={f} value={f}>
                    {FLAVOUR_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Duplicate Warning */}
        {duplicateWarning && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2">
            <div className="flex items-start gap-2.5 text-sm text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <p>{duplicateWarning}</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pl-6">
              <input
                type="checkbox"
                checked={allowDuplicate}
                onChange={(e) => setAllowDuplicate(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Save anyway as a duplicate entry
            </label>
          </div>
        )}

        {/* Album Selection or Inline Create */}
        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Album (optional)
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "none", label: "Single (No Album)" },
                { id: "existing", label: "Existing Album" },
                { id: "new", label: "+ Create New Album" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAlbumMode(opt.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                  albumMode === opt.id
                    ? "bg-foreground text-background border-foreground"
                    : "bg-surface-elevated text-muted border-border hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {albumMode === "existing" && (
            <select
              aria-label="Select existing album"
              value={albumId}
              onChange={(e) => setAlbumId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
            >
              <option value="">Choose an album...</option>
              {albumsQuery.data?.items.map((album) => (
                <option key={album.id} value={album.id}>
                  {album.title}
                </option>
              ))}
            </select>
          )}

          {albumMode === "new" && (
            <Input
              aria-label="New album title"
              placeholder="Enter new album title..."
              value={newAlbumTitle}
              onChange={(e) => setNewAlbumTitle(e.target.value)}
            />
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={createSong.isPending || uploadingAudio || extractingMeta}
          >
            <Music className="h-4 w-4" />
            {createSong.isPending ? "Saving..." : "Publish Track"}
          </Button>
        </div>
      </form>
    </div>
  );
}
