import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { z } from "zod";
import type { IntouchPayService } from "../services/intouchPayService.js";

const paymentSchema = z.object({
  amount: z.coerce.number().positive(),
  mobilePhone: z.string().min(5),
  callbackUrl: z.string().url().optional(),
});

const depositSchema = z.object({
  amount: z.coerce.number().positive(),
  mobilePhone: z.string().min(5),
  withdrawCharge: z.coerce
    .number()
    .int()
    .refine((value) => value === 0 || value === 1, {
      message: "withdrawCharge must be 0 or 1",
    })
    .optional(),
  reason: z.string().max(128).optional(),
  sid: z.string().max(64).optional(),
});

const statusSchema = z.object({
  requestTransactionId: z.string().optional(),
  transactionId: z.string().optional(),
});

const webhookEnvelopeSchema = z
  .object({
    jsonpayload: z.record(z.any()).optional(),
  })
  .catchall(z.any());

const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => unknown) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      console.log(error)
      next(error);
    }
  };

export const buildIntouchPayRouter = (service: IntouchPayService) => {
  const router = Router();

  router.post(
    "/request-payment",
    asyncHandler(async (req, res) => {
      const payload = paymentSchema.parse(req.body);
      const response = await service.requestPayment(payload);
      res.json(response);
    })
  );

  router.post(
    "/request-deposit",
    asyncHandler(async (req, res) => {
      const payload = depositSchema.parse(req.body);
      const response = await service.requestDeposit(payload);
      res.json(response);
    })
  );

  router.post(
    "/check-payment-status",
    asyncHandler(async (req, res) => {
      const payload = statusSchema.parse(req.body);
      const response = await service.checkStatus(payload);
      res.json(response);
    })
  );

  router.get(
    "/check-balance",
    asyncHandler(async (_req, res) => {
      const response = await service.checkBalance();
      res.json(response);
    })
  );

  router.post(
    "/webhook/payment-callback",
    asyncHandler(async (req, res) => {
      const payload = webhookEnvelopeSchema.parse(req.body);
      const response = await service.handleWebhook(payload);
      res.json(response);
    })
  );

  router.get(
    "/transactions/:requestTransactionId",
    asyncHandler(async (req, res) => {
      const record = await service.getTransactionByRequestTransactionId(
        req.params.requestTransactionId
      );
      if (!record) {
        return res.status(404).json({
          success: false,
          message: "Transaction not found",
        });
      }
      return res.json(record);
    })
  );

  router.get(
    "/transactions/by-transaction/:transactionId",
    asyncHandler(async (req, res) => {
      const record = await service.getTransactionByTransactionId(
        req.params.transactionId
      );
      if (!record) {
        return res.status(404).json({
          success: false,
          message: "Transaction not found",
        });
      }
      return res.json(record);
    })
  );

  router.get("/health", (_req, res) => {
    res.json({
      status: "UP",
      service: "IntouchPay Node Integration",
    });
  });

  return router;
};
