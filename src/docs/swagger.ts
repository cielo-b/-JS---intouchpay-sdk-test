import swaggerJsdoc from "swagger-jsdoc";
import { appConfig } from "../config/env.js";

const servers = [
  {
    url: `http://localhost:${appConfig.port}`,
    description: "Local development",
  },
];

if (appConfig.appBaseUrl) {
  servers.push({
    url: appConfig.appBaseUrl.replace(/\/+$/, ""),
    description: "Configured base URL",
  });
}

const swaggerDefinition = {
  openapi: "3.0.3",
  info: {
    title: "IntouchPay Node Adapter",
    version: "0.1.0",
    description:
      "Express/TypeScript façade for the IntouchPay Partner API. All gateway calls are brokered through @d-merci/intouchpay-client.",
  },
  servers,
  components: {
    schemas: {
      PaymentRequest: {
        type: "object",
        required: ["amount", "mobilePhone"],
        properties: {
          amount: { type: "number", example: 1000 },
          mobilePhone: { type: "string", example: "2507XXXXXXX" },
          callbackUrl: { type: "string", format: "uri" },
        },
      },
      DepositRequest: {
        type: "object",
        required: ["amount", "mobilePhone"],
        properties: {
          amount: { type: "number", example: 500 },
          mobilePhone: { type: "string" },
          withdrawCharge: {
            type: "integer",
            enum: [0, 1],
            description:
              "Whether IntouchPay should charge withdrawal fees (0 or 1).",
          },
          reason: { type: "string" },
          sid: { type: "string" },
        },
      },
      StatusRequest: {
        type: "object",
        properties: {
          requestTransactionId: { type: "string" },
          transactionId: { type: "string" },
        },
      },
      WebhookEnvelope: {
        type: "object",
        properties: {
          jsonpayload: {
            $ref: "#/components/schemas/WebhookPayload",
          },
        },
        additionalProperties: true,
      },
      WebhookPayload: {
        type: "object",
        properties: {
          requesttransactionid: { type: "string" },
          transactionid: { type: "string" },
          responsecode: { type: "string" },
          status: { type: "string" },
          statusdesc: { type: "string" },
          referenceno: { type: "string" },
        },
      },
      IntouchPayResponse: {
        type: "object",
        properties: {
          success: { type: "boolean" },
          status: { type: "string" },
          message: { type: "string" },
          responsecode: { type: "string" },
          requesttransactionid: { type: "string" },
          transactionid: { type: "string" },
          referenceno: { type: "string" },
          balance: { type: "string" },
        },
      },
      TransactionRecord: {
        type: "object",
        properties: {
          requestTransactionId: { type: "string" },
          transactionId: { type: "string" },
          referenceId: { type: "string" },
          amount: { type: "number" },
          mobilePhone: { type: "string" },
          callbackUrl: { type: "string" },
          status: { type: "string" },
          message: { type: "string" },
          responseCode: { type: "string" },
          success: { type: "boolean" },
          kind: { type: "string", enum: ["PAYMENT", "DEPOSIT", "STATUS"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
    },
  },
  paths: {
    "/api/v1/request-payment": {
      post: {
        tags: ["IntouchPay"],
        summary: "Initiate a customer payment request",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/PaymentRequest",
              },
            },
          },
        },
        responses: {
          200: {
            description: "Gateway response",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/IntouchPayResponse",
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/request-deposit": {
      post: {
        tags: ["IntouchPay"],
        summary: "Initiate a deposit request",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/DepositRequest",
              },
            },
          },
        },
        responses: {
          200: {
            description: "Gateway response",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/IntouchPayResponse",
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/check-payment-status": {
      post: {
        tags: ["IntouchPay"],
        summary: "Check payment status",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/StatusRequest",
              },
            },
          },
        },
        responses: {
          200: {
            description: "Gateway response",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/IntouchPayResponse",
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/check-balance": {
      get: {
        tags: ["IntouchPay"],
        summary: "Retrieve configured account balance",
        responses: {
          200: {
            description: "Gateway response",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/IntouchPayResponse",
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/webhook/payment-callback": {
      post: {
        tags: ["IntouchPay"],
        summary: "Webhook endpoint for IntouchPay callbacks",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/WebhookEnvelope",
              },
            },
          },
        },
        responses: {
          200: {
            description: "Acknowledged",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string" },
                    success: { type: "boolean" },
                    request_id: { type: "string" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/transactions/{requestTransactionId}": {
      get: {
        tags: ["Transactions"],
        summary: "Lookup cached transaction by requestTransactionId",
        parameters: [
          {
            name: "requestTransactionId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Cached snapshot",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TransactionRecord",
                },
              },
            },
          },
          404: {
            description: "Not found",
          },
        },
      },
    },
    "/api/v1/transactions/by-transaction/{transactionId}": {
      get: {
        tags: ["Transactions"],
        summary: "Lookup cached transaction by gateway transactionId",
        parameters: [
          {
            name: "transactionId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Cached snapshot",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TransactionRecord",
                },
              },
            },
          },
          404: {
            description: "Not found",
          },
        },
      },
    },
    "/api/v1/health": {
      get: {
        tags: ["Diagnostics"],
        summary: "Health check",
      },
    },
  },
};

export const swaggerSpec = swaggerJsdoc({
  definition: swaggerDefinition,
  apis: [],
});
