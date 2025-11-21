import { Pool } from "pg";
import { appConfig } from "../config/env.js";
import { logger } from "../utils/logger.js";

export const pool = new Pool({
  connectionString: appConfig.databaseUrl,
});

pool.on("error", (error) => {
  logger.error({ error }, "Unexpected Postgres error");
});
