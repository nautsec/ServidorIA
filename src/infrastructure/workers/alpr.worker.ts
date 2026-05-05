import { parentPort } from "node:worker_threads";

if (!parentPort) {
  throw new Error("alpr.worker debe ejecutarse como worker thread");
}

type WorkerInput = {
  imagePath: string;
  modelPath: string;
};

type WorkerSuccess = {
  ok: true;
  detections: Array<{
    plateText: string;
    confidence: number;
    bbox: { x: number; y: number; width: number; height: number };
  }>;
};

type WorkerFail = {
  ok: false;
  errorCode: string;
  errorMessage: string;
};

async function runInference(input: WorkerInput): Promise<WorkerSuccess | WorkerFail> {
  try {
    const ort = await import("onnxruntime-node");
    if (!input.modelPath) {
      return {
        ok: false,
        errorCode: "MODEL_NOT_CONFIGURED",
        errorMessage: "ALPR_ONNX_MODEL_PATH no configurado"
      };
    }

    // Placeholder seguro para el esqueleto: crea la session para validar disponibilidad
    // y deja la inferencia real para el siguiente paso de integración del pipeline.
    await ort.InferenceSession.create(input.modelPath);

    return {
      ok: false,
      errorCode: "PIPELINE_NOT_IMPLEMENTED",
      errorMessage: "Pipeline de inferencia ONNX no implementada (faltan pre/postprocesamiento y decode)."
    };
  } catch (error) {
    return {
      ok: false,
      errorCode: "INFERENCE_ERROR",
      errorMessage: error instanceof Error ? error.message : "Inference error"
    };
  }
}

parentPort.on("message", async (message: WorkerInput) => {
  const result = await runInference(message);
  parentPort?.postMessage(result);
});
