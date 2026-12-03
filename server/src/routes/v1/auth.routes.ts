import { Router, type Request } from "express";
import { loginSchema, registerSchema, updateProfileSchema } from "@music-manager/shared";
import type { AppConfig } from "../../config/env.js";
import type { Repositories } from "../../database/repositories.js";
import { AppError } from "../../lib/errors.js";
import { createRequireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiter } from "../../middleware/security.js";
import { validateBody } from "../../middleware/validate.js";
import {
  clearRefreshCookie,
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
  toPublicUser,
  type AuthService,
} from "../../services/auth.service.js";

function isMobileClient(req: Request): boolean {
  return String(req.headers["x-client-type"] ?? "").toLowerCase() === "mobile";
}

function getRefreshTokenFromRequest(req: Request): string | undefined {
  const bodyToken =
    typeof req.body === "object" && req.body !== null && typeof (req.body as { refreshToken?: unknown }).refreshToken === "string"
      ? (req.body as { refreshToken: string }).refreshToken
      : undefined;
  const cookieToken =
    typeof req.cookies?.[REFRESH_COOKIE_NAME] === "string"
      ? (req.cookies[REFRESH_COOKIE_NAME] as string)
      : undefined;
  return bodyToken || cookieToken;
}

export function createAuthRouter(
  repositories: Repositories,
  authService: AuthService,
  config: AppConfig,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(authService);
  const authLimiter = createAuthRateLimiter(config);

  router.post("/register", authLimiter, validateBody(registerSchema), async (req, res, next) => {
    try {
      const session = await authService.register(req.body);
      setRefreshCookie(res, session.refreshToken, config);
      res.status(201).json({
        user: session.user,
        accessToken: session.accessToken,
        ...(isMobileClient(req) ? { refreshToken: session.refreshToken } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/login", authLimiter, validateBody(loginSchema), async (req, res, next) => {
    try {
      const session = await authService.login(req.body);
      setRefreshCookie(res, session.refreshToken, config);
      res.status(200).json({
        user: session.user,
        accessToken: session.accessToken,
        ...(isMobileClient(req) ? { refreshToken: session.refreshToken } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/refresh", authLimiter, async (req, res, next) => {
    try {
      const rawToken = getRefreshTokenFromRequest(req);
      if (!rawToken) {
        throw new AppError(401, "MISSING_REFRESH_TOKEN", "Refresh token is required");
      }
      const session = await authService.refresh(rawToken);
      setRefreshCookie(res, session.refreshToken, config);
      res.status(200).json({
        user: session.user,
        accessToken: session.accessToken,
        ...(isMobileClient(req) ? { refreshToken: session.refreshToken } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/logout", async (req, res, next) => {
    try {
      const rawToken = getRefreshTokenFromRequest(req);
      await authService.logout(rawToken);
      clearRefreshCookie(res, config);
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get("/me", requireAuth, async (req, res, next) => {
    try {
      const user = await repositories.users.findById(req.user!.id);
      if (!user) {
        throw new AppError(404, "USER_NOT_FOUND", "User not found");
      }
      res.status(200).json({ user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/me", requireAuth, validateBody(updateProfileSchema), async (req, res, next) => {
    try {
      const updated = await repositories.users.update(req.user!.id, req.body);
      if (!updated) {
        throw new AppError(404, "USER_NOT_FOUND", "User not found");
      }
      res.status(200).json({ user: toPublicUser(updated) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
