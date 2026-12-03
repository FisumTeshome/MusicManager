import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { CookieOptions, Response } from "express";
import type { User } from "@music-manager/shared";
import type { AppConfig } from "../config/env.js";
import type { Repositories, RepositoryUser } from "../database/repositories.js";
import { AppError } from "../lib/errors.js";

export const REFRESH_COOKIE_NAME = "mm_refresh_token";
const BCRYPT_ROUNDS = 12;

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: "access";
}

export interface IssuedSession {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export function toPublicUser(user: RepositoryUser): User {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  };
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function refreshCookieOptions(config: AppConfig): CookieOptions {
  const isProd = config.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/api/v1/auth",
    maxAge: config.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  };
}

export function setRefreshCookie(res: Response, token: string, config: AppConfig): void {
  res.cookie(REFRESH_COOKIE_NAME, token, refreshCookieOptions(config));
}

export function clearRefreshCookie(res: Response, config: AppConfig): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...refreshCookieOptions(config),
    maxAge: undefined,
  });
}

export function createAuthService(repositories: Repositories, config: AppConfig) {
  function signAccessToken(user: RepositoryUser): string {
    const payload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      type: "access",
    };
    return jwt.sign(payload, config.jwtAccessSecret, {
      expiresIn: config.jwtAccessExpiresIn as NonNullable<jwt.SignOptions["expiresIn"]>,
    });
  }

  function verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, config.jwtAccessSecret) as AccessTokenPayload;
      if (!decoded?.sub || decoded.type !== "access") {
        throw new AppError(401, "INVALID_TOKEN", "Invalid access token");
      }
      return decoded;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, "INVALID_TOKEN", "Access token expired or invalid");
    }
  }

  async function issueSession(user: RepositoryUser): Promise<IssuedSession> {
    const accessToken = signAccessToken(user);
    const rawRefreshToken = crypto.randomBytes(48).toString("base64url");
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1000);

    await repositories.refreshTokens.create({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  async function register(input: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<IssuedSession> {
    const email = input.email.trim().toLowerCase();
    const existing = await repositories.users.findByEmail(email);
    if (existing) {
      throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const user = await repositories.users.create({
      email,
      displayName: input.displayName.trim(),
      passwordHash,
      avatarUrl: null,
    });

    return issueSession(user);
  }

  async function login(input: { email: string; password: string }): Promise<IssuedSession> {
    const email = input.email.trim().toLowerCase();
    const user = await repositories.users.findByEmail(email);
    if (!user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    return issueSession(user);
  }

  async function refresh(rawRefreshToken: string): Promise<IssuedSession> {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const stored = await repositories.refreshTokens.findByTokenHash(tokenHash);
    if (!stored) {
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid");
    }

    // Reuse detection: if an already-revoked token is presented, revoke the user's token family
    if (stored.revokedAt) {
      await repositories.refreshTokens.revokeAllForUser(stored.userId);
      throw new AppError(
        401,
        "REFRESH_TOKEN_REUSED",
        "Session invalidated due to token reuse. Please sign in again.",
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await repositories.refreshTokens.revoke(stored.id);
      throw new AppError(401, "REFRESH_TOKEN_EXPIRED", "Refresh token has expired");
    }

    const user = await repositories.users.findById(stored.userId);
    if (!user) {
      await repositories.refreshTokens.revoke(stored.id);
      throw new AppError(401, "USER_NOT_FOUND", "Account no longer exists");
    }

    // Rotate refresh token
    const newRawToken = crypto.randomBytes(48).toString("base64url");
    const newHash = hashRefreshToken(newRawToken);
    const expiresAt = new Date(Date.now() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
    const replacement = await repositories.refreshTokens.create({
      userId: user.id,
      tokenHash: newHash,
      expiresAt,
    });
    await repositories.refreshTokens.revoke(stored.id, replacement.id);

    return {
      user: toPublicUser(user),
      accessToken: signAccessToken(user),
      refreshToken: newRawToken,
    };
  }

  async function logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const stored = await repositories.refreshTokens.findByTokenHash(tokenHash);
    if (stored && !stored.revokedAt) {
      await repositories.refreshTokens.revoke(stored.id);
    }
  }

  return {
    register,
    login,
    refresh,
    logout,
    verifyAccessToken,
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
