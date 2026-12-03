import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import type { ApiError } from "@music-manager/shared";

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string[] | undefined>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    if (fields) this.fields = fields;
  }
}

export function formatZodFields(error: ZodError): Record<string, string[] | undefined> {
  const fields: Record<string, string[] | undefined> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    const list = fields[key] ?? [];
    list.push(issue.message);
    fields[key] = list;
  }
  return fields;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    const payload: ApiError = {
      status: err.status,
      code: err.code,
      message: err.message,
      ...(err.fields ? { fields: err.fields } : {}),
    };
    res.status(err.status).json(payload);
    return;
  }

  if (err instanceof ZodError) {
    const payload: ApiError = {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid request payload",
      fields: formatZodFields(err),
    };
    res.status(400).json(payload);
    return;
  }

  // Handle Prisma unique constraint or Mongo duplicate key errors cleanly
  const maybeErr = err as { code?: string | number; message?: string };
  if (maybeErr?.code === "P2002" || maybeErr?.code === 11000) {
    const payload: ApiError = {
      status: 409,
      code: "CONFLICT",
      message: "Resource already exists",
    };
    res.status(409).json(payload);
    return;
  }

  if (process.env.NODE_ENV !== "test") {
    console.error("[API ERROR]", err);
  }

  const payload: ApiError = {
    status: 500,
    code: "INTERNAL_ERROR",
    message: "An unexpected server error occurred",
  };
  res.status(500).json(payload);
}

export function notFoundHandler(_req: Request, res: Response): void {
  const payload: ApiError = {
    status: 404,
    code: "NOT_FOUND",
    message: "Route not found",
  };
  res.status(404).json(payload);
}
