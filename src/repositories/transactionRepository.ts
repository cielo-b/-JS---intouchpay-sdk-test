import type {
  IntouchPayResponse,
  WebhookPayload,
} from "@d-merci/intouchpay-client";
import { Pool } from "pg";
import { logger } from "../utils/logger.js";
import { pool } from "../db/pool.js";

export type TransactionKind = "PAYMENT" | "DEPOSIT" | "STATUS";

export interface TransactionRecord {
  requestTransactionId?: string;
  transactionId?: string;
  referenceId?: string;
  amount?: number;
  mobilePhone?: string;
  callbackUrl?: string;
  status?: string;
  message?: string;
  responseCode?: string;
  success?: boolean;
  kind: TransactionKind;
  createdAt: Date;
  updatedAt: Date;
}

interface GatewayContext {
  amount?: number;
  mobilePhone?: string;
  callbackUrl?: string;
}

export class TransactionRepository {
  constructor(private readonly pool: Pool) {}

  async init(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        kind TEXT NOT NULL,
        request_transaction_id TEXT UNIQUE,
        transaction_id TEXT,
        reference_id TEXT,
        amount NUMERIC,
        mobile_phone TEXT,
        callback_url TEXT,
        status TEXT,
        message TEXT,
        response_code TEXT,
        success BOOLEAN,
        raw_response JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await this.pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS transactions_transaction_id_idx
      ON transactions (transaction_id)
      WHERE transaction_id IS NOT NULL;
    `);

    logger.info("✅ Transaction table is ready");
  }

  async saveFromGateway(
    kind: TransactionKind,
    response: IntouchPayResponse | undefined,
    context: GatewayContext
  ): Promise<void> {
    if (!response?.requesttransactionid) {
      logger.warn(
        { kind },
        "Skipping transaction persistence because requesttransactionid is missing"
      );
      return;
    }

    const text = `
      INSERT INTO transactions (
        kind,
        request_transaction_id,
        transaction_id,
        reference_id,
        amount,
        mobile_phone,
        callback_url,
        status,
        message,
        response_code,
        success,
        raw_response,
        updated_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW()
      )
      ON CONFLICT (request_transaction_id)
      DO UPDATE SET
        kind = EXCLUDED.kind,
        transaction_id = EXCLUDED.transaction_id,
        reference_id = EXCLUDED.reference_id,
        amount = EXCLUDED.amount,
        mobile_phone = EXCLUDED.mobile_phone,
        callback_url = EXCLUDED.callback_url,
        status = EXCLUDED.status,
        message = EXCLUDED.message,
        response_code = EXCLUDED.response_code,
        success = EXCLUDED.success,
        raw_response = EXCLUDED.raw_response,
        updated_at = NOW();
    `;

    await this.pool.query(text, [
      kind,
      response.requesttransactionid,
      response.transactionid ?? null,
      response.referenceno ?? null,
      context.amount ?? null,
      context.mobilePhone ?? null,
      context.callbackUrl ?? null,
      response.status ?? null,
      response.message ?? null,
      response.responsecode ?? null,
      typeof response.success === "boolean" ? response.success : null,
      JSON.stringify(response),
    ]);
  }

  async updateFromWebhook(payload: WebhookPayload): Promise<void> {
    const requestId = payload.requesttransactionid;
    const transactionId = payload.transactionid;

    if (!requestId && !transactionId) {
      logger.warn("Webhook payload missing identifiers, skipping persistence");
      return;
    }

    const text = `
      UPDATE transactions
      SET
        transaction_id = COALESCE($2, transaction_id),
        reference_id = COALESCE($3, reference_id),
        status = COALESCE($4, status),
        message = COALESCE($5, message),
        response_code = COALESCE($6, response_code),
        success = COALESCE($7, success),
        updated_at = NOW()
      WHERE request_transaction_id = COALESCE($1,
        (SELECT request_transaction_id FROM transactions WHERE transaction_id = $2 LIMIT 1)
      );
    `;

    await this.pool.query(text, [
      requestId ?? null,
      transactionId ?? null,
      payload.referenceno ?? null,
      payload.status ?? null,
      payload.statusdesc ?? null,
      payload.responsecode ?? null,
      this.determineSuccess(payload.status),
    ]);
  }

  async findByRequestTransactionId(
    id: string
  ): Promise<TransactionRecord | null> {
    const result = await this.pool.query(
      `SELECT * FROM transactions WHERE request_transaction_id = $1`,
      [id]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async findByTransactionId(id: string): Promise<TransactionRecord | null> {
    const result = await this.pool.query(
      `SELECT * FROM transactions WHERE transaction_id = $1`,
      [id]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async shutdown(): Promise<void> {
    await this.pool.end();
  }

  private determineSuccess(status?: string): boolean | null {
    if (!status) {
      return null;
    }
    const normalized = status.toUpperCase();
    if (["SUCCESS", "COMPLETED", "DONE"].includes(normalized)) {
      return true;
    }
    if (["FAILED", "REJECTED", "CANCELLED"].includes(normalized)) {
      return false;
    }
    return null;
  }
}

const mapRow = (row: any): TransactionRecord => ({
  requestTransactionId: row.request_transaction_id ?? undefined,
  transactionId: row.transaction_id ?? undefined,
  referenceId: row.reference_id ?? undefined,
  amount: row.amount !== null ? Number(row.amount) : undefined,
  mobilePhone: row.mobile_phone ?? undefined,
  callbackUrl: row.callback_url ?? undefined,
  status: row.status ?? undefined,
  message: row.message ?? undefined,
  responseCode: row.response_code ?? undefined,
  success:
    typeof row.success === "boolean" ? row.success : row.success ?? undefined,
  kind: row.kind,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const transactionRepository = new TransactionRepository(pool);
