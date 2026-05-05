import { EventEmitter } from "node:events";
import { env } from "./infrastructure/config/env.js";
import { logger } from "./infrastructure/observability/logger.js";
import { EventEmitterBusAdapter } from "./infrastructure/adapters/out/events/EventEmitterBusAdapter.js";
import { InMemoryMetricsAdapter } from "./infrastructure/adapters/out/metrics/InMemoryMetricsAdapter.js";
import { NodeTempFileAdapter } from "./infrastructure/adapters/out/storage/NodeTempFileAdapter.js";
import { OnnxRuntimeAlprAdapter } from "./infrastructure/adapters/out/alpr/OnnxRuntimeAlprAdapter.js";
import { FastAlprPythonAdapter } from "./infrastructure/adapters/out/alpr/FastAlprPythonAdapter.js";
import { AnalyzePlateUseCase } from "./application/use-cases/AnalyzePlateUseCase.js";
import { GetHealthUseCase } from "./application/use-cases/GetHealthUseCase.js";
import { ExpressServer } from "./infrastructure/adapters/in/http/ExpressServer.js";
import { ALPR_EVENTS } from "./domain/events/AlprEvents.js";

async function bootstrap() {
  const emitter = new EventEmitter();
  const eventBus = new EventEmitterBusAdapter(emitter);
  const metrics = new InMemoryMetricsAdapter();
  const storage = new NodeTempFileAdapter(env.maxImageBytes);
  const engineMode = env.engineMode || (env.onnxModelPath ? "onnx" : "python");
  logger.info(`Engine mode: ${engineMode}`);

  const engine =
    engineMode === "onnx"
      ? new OnnxRuntimeAlprAdapter(env.onnxModelPath, env.onnxTimeoutMs)
      : new FastAlprPythonAdapter(
          env.pythonBin,
          env.detectorModel,
          env.ocrModel,
          env.pythonTimeoutMs
        );

  emitter.on(ALPR_EVENTS.requested, (payload) => logger.info("analysis requested", payload));
  emitter.on(ALPR_EVENTS.succeeded, (payload) => logger.info("analysis succeeded", payload));
  emitter.on(ALPR_EVENTS.failed, (payload) => logger.error("analysis failed", payload));

  await engine.initialize();

  const analyzeUseCase = new AnalyzePlateUseCase(engine, storage, metrics, eventBus);
  const healthUseCase = new GetHealthUseCase(engine, metrics);
  const server = new ExpressServer(analyzeUseCase, healthUseCase, env.maxRequestBytes);

  await server.listen(env.host, env.port);
  logger.info(`ALPR service listening on http://${env.host}:${env.port}`);
}

bootstrap().catch((error) => {
  logger.error("Fatal startup error", error);
  process.exit(1);
});
