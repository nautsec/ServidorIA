import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AnalyzePlateUseCase } from "../../../../../application/use-cases/AnalyzePlateUseCase.js";
import { GetHealthUseCase } from "../../../../../application/use-cases/GetHealthUseCase.js";
import {
  EngineNotReadyError,
  PipelineNotImplementedError,
  ValidationError
} from "../../../../../application/errors/ApplicationErrors.js";

const analyzeSchema = z.object({
  image_base64: z.string().min(1)
});

export function buildAlprRouter(
  analyzeUseCase: AnalyzePlateUseCase,
  healthUseCase: GetHealthUseCase
) {
  const router = Router();

  router.get("/health", (_req, res) => {
    const health = healthUseCase.execute();
    const statusCode = health.engineReady ? 200 : 503;
    return res.status(statusCode).json({
      status: health.status,
      engine_ready: health.engineReady,
      metrics: health.metrics,
      provider: health.provider
    });
  });

  router.post("/analyze", async (req, res) => {
    try {
      const parsed = analyzeSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError("No se recibio image_base64 valido");
      }

      const result = await analyzeUseCase.execute({
        imageBase64: parsed.data.image_base64,
        requestId: randomUUID()
      });

      return res.status(200).json({ success: true, requestId: result.requestId, results: result.detections });
    } catch (error) {
      if (error instanceof ValidationError) {
        return res.status(400).json({ success: false, error: error.message });
      }
      if (error instanceof EngineNotReadyError) {
        return res.status(503).json({ success: false, error: error.message });
      }
      if (error instanceof PipelineNotImplementedError) {
        return res.status(501).json({ success: false, error: error.message });
      }
      return res.status(500).json({ success: false, error: "Error interno al procesar imagen" });
    }
  });

  return router;
}
