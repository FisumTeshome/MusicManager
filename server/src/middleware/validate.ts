import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";
import { AppError, formatZodFields } from "../lib/errors.js";

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        new AppError(400, "VALIDATION_ERROR", "Validation failed", formatZodFields(result.error)),
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new AppError(
          400,
          "VALIDATION_ERROR",
          "Invalid query parameters",
          formatZodFields(result.error),
        ),
      );
      return;
    }
    res.locals.validatedQuery = result.data;
    next();
  };
}
