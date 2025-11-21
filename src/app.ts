import express from "express";
import swaggerUi from "swagger-ui-express";
import { buildIntouchPayRouter } from "./routes/intouchPayRoutes.js";
import { IntouchPayService } from "./services/intouchPayService.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { logger } from "./utils/logger.js";
import { swaggerSpec } from "./docs/swagger.js";
import { transactionRepository } from "./repositories/transactionRepository.js";

export const createApp = async () => {
  await transactionRepository.init();
  const service = new IntouchPayService(transactionRepository);
  const app = express();

  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const duration = Date.now() - start;
      logger.info(
        {
          method: req.method,
          url: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: duration,
        },
        "HTTP request completed"
      );
    });
    next();
  });

  app.get("/api/v1", (_req, res) => {
    res.json({
      name: "IntouchPay Node Adapter",
      version: "0.1.0",
      success: true,
    });
  });

  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get("/api/docs.json", (_req, res) => {
    res.json(swaggerSpec);
  });

  app.use("/api/v1", buildIntouchPayRouter(service));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
