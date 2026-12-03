import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export function requestLogger(enabled: boolean) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const requestId = (req.headers["x-request-id"] as string | undefined) ?? randomUUID();
    res.setHeader("X-Request-Id", requestId);
    const startedAt = Date.now();

    res.on("finish", () => {
      if (!enabled) return;
      const entry = {
        level: res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      };
      console.log(JSON.stringify(entry));
    });

    next();
  };
}
