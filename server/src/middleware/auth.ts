import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors.js";
import type { AuthService } from "../services/auth.service.js";

export interface AuthenticatedUser {
  id: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

export function createRequireAuth(authService: AuthService) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }
    try {
      const payload = authService.verifyAccessToken(token);
      req.user = { id: payload.sub, email: payload.email };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function createOptionalAuth(authService: AuthService) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    try {
      const payload = authService.verifyAccessToken(token);
      req.user = { id: payload.sub, email: payload.email };
    } catch {
      // Ignore invalid optional token
    }
    next();
  };
}
