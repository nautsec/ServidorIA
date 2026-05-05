import express, { Express } from "express";
import { buildAlprRouter } from "./routes/alpr.routes.js";
import { AnalyzePlateUseCase } from "../../../../application/use-cases/AnalyzePlateUseCase.js";
import { GetHealthUseCase } from "../../../../application/use-cases/GetHealthUseCase.js";

export class ExpressServer {
  private readonly app: Express;

  constructor(
    analyzeUseCase: AnalyzePlateUseCase,
    healthUseCase: GetHealthUseCase,
    maxRequestBytes: number
  ) {
    this.app = express();
    this.app.use(express.json({ limit: `${maxRequestBytes}b` }));
    this.app.use(express.urlencoded({ extended: false, limit: `${maxRequestBytes}b` }));
    this.app.use("/api/alpr", buildAlprRouter(analyzeUseCase, healthUseCase));
    this.app.use((err: Error & { type?: string; status?: number; name?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
      const maybePayloadTooLarge =
        err?.type === "entity.too.large" ||
        err?.name === "PayloadTooLargeError" ||
        err?.status === 413;

      if (maybePayloadTooLarge) {
        return res.status(413).json({
          success: false,
          error: "Payload demasiado grande. Ajusta ALPR_MAX_REQUEST_BYTES o reduce la imagen."
        });
      }
      return next(err);
    });
  }

  listen(host: string, port: number): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(port, host, () => {
        resolve();
      });
    });
  }
}
