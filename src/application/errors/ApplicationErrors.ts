export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class EngineNotReadyError extends Error {
  constructor(message = "Motor ALPR no disponible") {
    super(message);
    this.name = "EngineNotReadyError";
  }
}

export class PipelineNotImplementedError extends Error {
  constructor(message = "Pipeline de inferencia ONNX no implementada") {
    super(message);
    this.name = "PipelineNotImplementedError";
  }
}
