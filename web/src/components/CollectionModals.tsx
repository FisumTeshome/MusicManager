import React, { useEffect, useState } from "react";
import { FLAVOURS, FLAVOUR_LABELS, type Album, type Flavour, type Song } from "@music-manager/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../lib/api";
import { songToTrack, usePlayerStore } from "../player/playerStore";
import { Button, Input, Modal } from "./ui/primitives";

export function EditSongModal({
  song,
  albums,
  onClose,
}: {
  song: Song | null;
  albums: Album[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const updateTrackMetadata = usePlayerStore((s) => s.actions.updateTrackMetadata);

  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [flavour, setFlavour] = useState<Flavour>("new_music");
  const [albumId, setAlbumId] = useState<string>("");

  useEffect(() => {
    if (song) {
      setTitle(song.title);
      setArtist(song.artist);
      setFlavour(song.flavour);
      setAlbumId(song.albumId ?? "");
    }
  }, [song]);

  const mutation = useMutation({
    mutationFn: () =>
      api.songs.update(song!.id, {
        title: title.trim(),
        artist: artist.trim(),
        flavour,
        albumId: albumId || null,
      }),
    onSuccess: (updated) => {
      updateTrackMetadata(songToTrack(updated));
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      toast.success("Song updated");
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !artist.trim()) return;
    mutation.mutate();
  };

  return (
    <Modal open={Boolean(song)} onOpenChange={(o) => !o && onClose()} title="Edit Song">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Title
          </label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Artist
          </label>
          <Input value={artist} onChange={(e) => setArtist(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Flavour
          </label>
          <select
            value={flavour}
            onChange={(e) => setFlavour(e.target.value as Flavour)}
            className="flex h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {FLAVOURS.map((f) => (
              <option key={f} value={f}>
                {FLAVOUR_LABELS[f]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Album
          </label>
          <select
            value={albumId}
            onChange={(e) => setAlbumId(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value="">Single (No album)</option>
            {albums.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CreatePlaylistModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (playlistId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      api.playlists.create({
        name: name.trim(),
        description: description.trim() || null,
        isPublic,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast.success(`Created playlist "${created.name}"`);
      setName("");
      setDescription("");
      setIsPublic(false);
      onOpenChange(false);
      onCreated?.(created.id);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Create Playlist"
      description="Organize your tracks into a custom listening context."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Playlist Name
          </label>
          <Input
            placeholder="e.g. Late Night Ethio-Jazz"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Description (optional)
          </label>
          <Input
            placeholder="What is the vibe?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-accent"
          />
          Make playlist public (shareable read-only link)
        </label>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Creating..." : "Create Playlist"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CreateAlbumModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (albumId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");

  const mutation = useMutation({
    mutationFn: () => api.albums.create({ title: title.trim() }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      toast.success(`Created album "${created.title}"`);
      setTitle("");
      onOpenChange(false);
      onCreated?.(created.id);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Create Album">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Album Title
          </label>
          <Input
            placeholder="e.g. Addis Reflections"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Creating..." : "Create Album"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
