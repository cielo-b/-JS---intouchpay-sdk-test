import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { IntouchPayError } from "@d-merci/intouchpay-client";
import { DatabaseError } from "pg";
import { logger } from "../utils/logger.js";
import { AppError } from "../errors/AppError.js";

export const notFoundHandler = (_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Endpoint not found",
  });
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (isJsonSyntaxError(err)) {
    logger.warn({ err }, "Malformed JSON payload");
    return res.status(400).json({
      success: false,
      message: "Request body must be valid JSON",
    });
  }

  if (err instanceof AppError) {
    logger.error({ err }, "Application error");
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      issues: err.flatten(),
    });
  }

  if (err instanceof IntouchPayError) {
    logger.warn({ err }, "IntouchPay gateway error");
    return res.status(502).json({
      success: false,
      message: err.message,
      response: err.response,
      detail: err.detail,
    });
  }

  if (err instanceof DatabaseError) {
    logger.error({ err }, "Database error");
    return res.status(500).json({
      success: false,
      message: "Database operation failed",
      detail: err.detail ?? err.code,
    });
  }

  logger.error({ err }, "Unhandled error");
  return res.status(500).json({
    success: false,
    message: err instanceof Error ? err.message : "Internal server error",
  });
};

const isJsonSyntaxError = (
  err: unknown
): err is SyntaxError & { status: number } => {
  if (!(err instanceof SyntaxError)) {
    return false;
  }
  const status = (err as unknown as { status?: unknown }).status;
  return typeof status === "number" && status === 400;
};
