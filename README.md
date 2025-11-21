## IntouchPay Node/Express Adapter

This project mirrors the Java `@initouchpay` service in Node.js. It exposes the same `/api/v1` endpoints, persists transaction snapshots in-memory, and delegates all gateway communication to the published `@d-merci/intouchpay-client` SDK.

### Prerequisites

- Node.js 18+
- IntouchPay sandbox or production credentials

### Environment variables

Create a `.env` file (or export the variables) before running the server:

```
INTOUCHPAY_USERNAME=your-username
INTOUCHPAY_ACCOUNT=your-account
INTOUCHPAY_PARTNER_PASSWORD=super-secret
DATABASE_URL=postgres://user:password@localhost:5432/intouchpay
INTOUCHPAY_BASE_URL=https://www.intouchpay.co.rw/api/   # optional override
INTOUCHPAY_TIMEOUT_MS=45000                             # optional
INTOUCHPAY_MAX_RETRIES=3                                # optional
INTOUCHPAY_RETRY_DELAY_MS=750                           # optional
APP_BASE_URL=https://your.public.host                  # optional (used to build default callback URLs)
PORT=4000
```

The server auto-creates a `transactions` table (if it doesn't exist) using the provided PostgreSQL connection. Make sure the database user has permission to create tables.

### Install & run

```bash
npm install

# Start a hot-reloading dev server
npm run dev

# Build & run in production mode
npm run build
npm start
```

### Interactive docs

The service exposes a Swagger UI at:

- `http://localhost:4000/api/docs`
- Raw spec: `http://localhost:4000/api/docs.json`

Use these endpoints to explore and trigger the IntouchPay flows directly from your browser once the server is running.

### Available endpoints

All routes live under `/api/v1`:

- `POST /request-payment`
- `POST /request-deposit`
- `POST /check-payment-status`
- `GET /check-balance`
- `POST /webhook/payment-callback`
- `GET /transactions/:requestTransactionId`
- `GET /transactions/by-transaction/:transactionId`
- `GET /health`

Each endpoint returns the raw IntouchPay gateway payload plus the cached transaction snapshot when available.

### Manual gateway sweep (optional)

The legacy harness script still exists for quick, sequential smoke tests:

```bash
npm run test:endpoints
```

Populate `INTOUCHPAY_TEST_MSISDN`, `INTP_TEST_AMOUNT`, etc., if you plan to use the script.
