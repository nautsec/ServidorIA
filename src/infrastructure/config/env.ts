function getNumber(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (!raw) return defaultValue;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : defaultValue;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  host: process.env.HOST ?? "127.0.0.1",
  port: getNumber("PORT", 8080),
  maxRequestBytes: getNumber("ALPR_MAX_REQUEST_BYTES", 15 * 1024 * 1024),
  maxImageBytes: getNumber("ALPR_MAX_IMAGE_BYTES", 10 * 1024 * 1024),
  onnxModelPath: process.env.ALPR_ONNX_MODEL_PATH ?? "",
  onnxTimeoutMs: getNumber("ALPR_ONNX_TIMEOUT_MS", 8000),
  engineMode: process.env.ALPR_ENGINE_MODE ?? "",
  detectorModel: process.env.ALPR_DETECTOR_MODEL ?? "yolo-v9-t-384-license-plate-end2end",
  ocrModel: process.env.ALPR_OCR_MODEL ?? "cct-xs-v2-global-model",
  pythonBin: process.env.ALPR_PYTHON_BIN ?? "python",
  pythonTimeoutMs: getNumber("ALPR_PYTHON_TIMEOUT_MS", 30000)
};
