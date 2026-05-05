import { Worker } from "node:worker_threads";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AlprEnginePort, EngineStatus } from "../../../../application/ports/out/AlprEnginePort.js";
import { PlateDetection } from "../../../../domain/entities/PlateDetection.js";
import { existsSync } from "node:fs";
import { PipelineNotImplementedError } from "../../../../application/errors/ApplicationErrors.js";

type WorkerResult =
  | { ok: true; detections: PlateDetection[] }
  | { ok: false; errorCode: string; errorMessage: string };

export class OnnxRuntimeAlprAdapter implements AlprEnginePort {
  private ready = false;
  private readonly provider = "CPUExecutionProvider";

  constructor(
    private readonly modelPath: string,
    private readonly timeoutMs: number
  ) {}

  async initialize(): Promise<void> {
    if (!this.modelPath) {
      this.ready = false;
      return;
    }

    if (!existsSync(this.modelPath)) {
      this.ready = false;
      return;
    }

    // Nota: el pipeline real de inferencia ONNX (pre/post) se implementará en el worker.
    this.ready = true;
  }

  async analyze(tempFilePath: string): Promise<PlateDetection[]> {
    const workerPath = resolve(
      fileURLToPath(new URL("../../../workers/alpr.worker.js", import.meta.url))
    );

    return new Promise<PlateDetection[]>((resolvePromise, rejectPromise) => {
      const worker = new Worker(workerPath);
      const timeout = setTimeout(() => {
        worker.terminate().catch(() => undefined);
        rejectPromise(new Error("Inference timeout"));
      }, this.timeoutMs);

      worker.once("message", (result: WorkerResult) => {
        clearTimeout(timeout);
        worker.terminate().catch(() => undefined);
        if (result.ok) resolvePromise(result.detections);
        else {
          if (result.errorCode === "PIPELINE_NOT_IMPLEMENTED") {
            rejectPromise(new PipelineNotImplementedError(result.errorMessage));
          } else {
            rejectPromise(new Error(result.errorMessage));
          }
        }
      });

      worker.once("error", (error) => {
        clearTimeout(timeout);
        rejectPromise(error);
      });

      worker.postMessage({ imagePath: tempFilePath, modelPath: this.modelPath });
    });
  }

  getStatus(): EngineStatus {
    return { ready: this.ready, provider: this.provider };
  }

  async shutdown(): Promise<void> {
    this.ready = false;
  }
}
