CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE "Flavour" AS ENUM (
  'religious_melody',
  'cultural',
  'abroad',
  'new_music',
  'oldies'
);

CREATE TABLE "users" (
  "id" UUID NOT NULL,
  "email" TEXT NOT NULL,
  "display_name" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "avatar_url" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE INDEX "users_email_idx" ON "users"("email");

CREATE TABLE "albums" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "cover_url" TEXT,
  "cover_key" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "albums_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "albums_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "albums_user_id_idx" ON "albums"("user_id");
CREATE INDEX "albums_title_trgm_idx" ON "albums" USING GIN ("title" gin_trgm_ops);

CREATE TABLE "songs" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "artist" TEXT NOT NULL,
  "album_id" UUID,
  "album_position" INTEGER,
  "flavour" "Flavour" NOT NULL,
  "duration_sec" INTEGER NOT NULL,
  "audio_url" TEXT NOT NULL,
  "audio_key" TEXT NOT NULL,
  "cover_url" TEXT,
  "cover_key" TEXT,
  "file_size" INTEGER NOT NULL,
  "mime_type" TEXT NOT NULL,
  "play_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "songs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "songs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "songs_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "albums"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "songs_user_id_idx" ON "songs"("user_id");
CREATE INDEX "songs_flavour_idx" ON "songs"("flavour");
CREATE INDEX "songs_album_id_idx" ON "songs"("album_id");
CREATE INDEX "songs_title_idx" ON "songs"("title");
CREATE INDEX "songs_artist_idx" ON "songs"("artist");
CREATE INDEX "songs_search_trgm_idx" ON "songs" USING GIN (("title" || ' ' || "artist") gin_trgm_ops);

CREATE TABLE "playlists" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "cover_url" TEXT,
  "cover_key" TEXT,
  "is_public" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "playlists_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "playlists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "playlists_user_id_idx" ON "playlists"("user_id");

CREATE TABLE "playlist_songs" (
  "playlist_id" UUID NOT NULL,
  "song_id" UUID NOT NULL,
  "position" INTEGER NOT NULL,
  "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "playlist_songs_pkey" PRIMARY KEY ("playlist_id", "song_id"),
  CONSTRAINT "playlist_songs_playlist_id_fkey" FOREIGN KEY ("playlist_id") REFERENCES "playlists"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "playlist_songs_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "playlist_songs_playlist_id_position_key" ON "playlist_songs"("playlist_id", "position");
CREATE INDEX "playlist_songs_song_id_idx" ON "playlist_songs"("song_id");

CREATE TABLE "favorites" (
  "user_id" UUID NOT NULL,
  "song_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "favorites_pkey" PRIMARY KEY ("user_id", "song_id"),
  CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "favorites_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "favorites_song_id_idx" ON "favorites"("song_id");

CREATE TABLE "play_history" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "song_id" UUID NOT NULL,
  "played_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "play_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "play_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "play_history_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "play_history_user_id_played_at_idx" ON "play_history"("user_id", "played_at");
CREATE INDEX "play_history_song_id_idx" ON "play_history"("song_id");

CREATE TABLE "refresh_tokens" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "revoked_at" TIMESTAMP(3),
  "replaced_by_token_id" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

CREATE TABLE "player_state" (
  "user_id" UUID NOT NULL,
  "context_type" TEXT NOT NULL,
  "context_id" TEXT,
  "queue_ids" JSONB NOT NULL,
  "current_index" INTEGER NOT NULL,
  "position" DOUBLE PRECISION NOT NULL,
  "shuffle" BOOLEAN NOT NULL DEFAULT false,
  "repeat" TEXT NOT NULL DEFAULT 'off',
  "volume" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "player_state_pkey" PRIMARY KEY ("user_id"),
  CONSTRAINT "player_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
