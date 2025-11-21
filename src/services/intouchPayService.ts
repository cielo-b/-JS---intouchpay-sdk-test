import {
  IntouchPayClient,
  IntouchPayError,
  IntouchPayResponse,
  createClientFromEnv,
  generateRequestId,
} from "@d-merci/intouchpay-client";
import type { WebhookEnvelope as SdkWebhookEnvelope } from "@d-merci/intouchpay-client";
import type {
  DepositRequestBody,
  PaymentRequestBody,
  StatusRequestBody,
} from "../types/api.js";
import type {
  TransactionRepository,
  TransactionKind,
} from "../repositories/transactionRepository.js";
import { appConfig } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { AppError } from "../errors/AppError.js";

export class IntouchPayService {
  private client: IntouchPayClient;

  constructor(
    private readonly repository: TransactionRepository,
    client?: IntouchPayClient
  ) {
    this.client = client ?? createClientFromEnv();
  }

  async requestPayment(body: PaymentRequestBody): Promise<IntouchPayResponse> {
    const callbackUrl = this.buildCallbackUrl(body.callbackUrl);
    logger.info(
      {
        amount: body.amount,
        mobilePhone: body.mobilePhone,
        callbackUrl,
      },
      "Initiating IntouchPay payment"
    );

    const response = await this.client.requestPayment({
      amount: body.amount,
      mobilePhone: body.mobilePhone,
      callbackUrl,
    });

    await this.persistTransaction("PAYMENT", response, {
      amount: body.amount,
      mobilePhone: body.mobilePhone,
      callbackUrl,
    });

    return response;
  }

  async requestDeposit(body: DepositRequestBody): Promise<IntouchPayResponse> {
    logger.info(
      {
        amount: body.amount,
        mobilePhone: body.mobilePhone,
        withdrawCharge: body.withdrawCharge,
        sid: body.sid,
      },
      "Initiating IntouchPay deposit"
    );

    const response = await this.client.requestDeposit({
      amount: body.amount,
      mobilePhone: body.mobilePhone,
      withdrawCharge: body.withdrawCharge,
      reason: body.reason,
      sid: body.sid,
    });

    await this.persistTransaction("DEPOSIT", response, {
      amount: body.amount,
      mobilePhone: body.mobilePhone,
    });
    return response;
  }

  async checkStatus(body: StatusRequestBody): Promise<IntouchPayResponse> {
    if (!body.requestTransactionId && !body.transactionId) {
      throw new IntouchPayError(
        "Either requestTransactionId or transactionId is required"
      );
    }

    logger.info(
      {
        requestTransactionId: body.requestTransactionId,
        transactionId: body.transactionId,
      },
      "Checking IntouchPay transaction status"
    );

    const response = await this.client.checkPaymentStatus({
      requestTransactionId: body.requestTransactionId,
      transactionId: body.transactionId,
    });

    await this.persistTransaction("STATUS", response, {});
    return response;
  }

  async checkBalance(): Promise<IntouchPayResponse> {
    logger.info("Checking IntouchPay account balance");
    return this.client.checkBalance();
  }

  async handleWebhook(envelope: SdkWebhookEnvelope) {
    const payload = await this.client.parseWebhook(envelope);
    try {
      await this.repository.updateFromWebhook(payload);
    } catch (error) {
      logger.error({ error }, "Failed to persist webhook payload");
      throw new AppError("Failed to persist webhook payload", 500, {
        code: "DB_PERSIST_FAILURE",
        cause: error,
      });
    }
    logger.info({ payload }, "Processed IntouchPay webhook");
    return {
      message: "success",
      success: true,
      request_id: payload.requesttransactionid ?? generateRequestId(),
    };
  }

  async getTransactionByRequestTransactionId(id: string) {
    return this.repository.findByRequestTransactionId(id);
  }

  async getTransactionByTransactionId(id: string) {
    return this.repository.findByTransactionId(id);
  }

  private buildCallbackUrl(explicit?: string) {
    if (explicit && explicit.trim().length > 0) {
      return explicit.trim();
    }
    const base =
      appConfig.appBaseUrl ??
      (process.env.PUBLIC_BASE_URL
        ? process.env.PUBLIC_BASE_URL.replace(/\/+$/, "")
        : `http://localhost:${appConfig.port}`);
    return `${base.replace(/\/+$/, "")}${appConfig.webhookPath}`;
  }

  private async persistTransaction(
    kind: TransactionKind,
    response: IntouchPayResponse,
    context: { amount?: number; mobilePhone?: string; callbackUrl?: string }
  ) {
    try {
      await this.repository.saveFromGateway(kind, response, context);
    } catch (error) {
      logger.error({ error }, "Failed to persist transaction");
      throw new AppError("Failed to persist transaction", 500, {
        code: "DB_PERSIST_FAILURE",
        cause: error,
      });
    }
  }
}
