import { randomUUID } from "node:crypto";
import { ImagePayload } from "../../domain/value-objects/ImagePayload.js";
import {
  ALPR_EVENTS,
  AlprFailedEvent,
  AlprRequestedEvent,
  AlprSucceededEvent
} from "../../domain/events/AlprEvents.js";
import { AnalyzePlateCommand } from "../ports/in/AnalyzePlateCommand.js";
import { AlprEnginePort } from "../ports/out/AlprEnginePort.js";
import { TempStoragePort } from "../ports/out/TempStoragePort.js";
import { MetricsPort } from "../ports/out/MetricsPort.js";
import { EventBusPort } from "../ports/out/EventBusPort.js";
import { EngineNotReadyError } from "../errors/ApplicationErrors.js";

export class AnalyzePlateUseCase {
  constructor(
    private readonly engine: AlprEnginePort,
    private readonly tempStorage: TempStoragePort,
    private readonly metrics: MetricsPort,
    private readonly eventBus: EventBusPort
  ) {}

  async execute(command: AnalyzePlateCommand) {
    const requestId = command.requestId || randomUUID();
    const started = Date.now();

    if (!this.engine.getStatus().ready) {
      throw new EngineNotReadyError();
    }

    const requestedEvent: AlprRequestedEvent = {
      requestId,
      timestamp: new Date().toISOString()
    };
    this.eventBus.publish(ALPR_EVENTS.requested, requestedEvent);

    this.metrics.incTotal();
    const payload = new ImagePayload(command.imageBase64);

    let tempFilePath: string | null = null;
    try {
      tempFilePath = await this.tempStorage.saveFromBase64(payload.base64);
      const detections = await this.engine.analyze(tempFilePath);

      this.metrics.incOk();
      const successEvent: AlprSucceededEvent = {
        requestId,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - started,
        provider: this.engine.getStatus().provider,
        detections
      };
      this.eventBus.publish(ALPR_EVENTS.succeeded, successEvent);

      return { requestId, detections };
    } catch (error) {
      this.metrics.incError();
      const failedEvent: AlprFailedEvent = {
        requestId,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - started,
        provider: this.engine.getStatus().provider,
        errorCode: "ALPR_ANALYSIS_FAILED",
        errorMessage: error instanceof Error ? error.message : "Unknown error"
      };
      this.eventBus.publish(ALPR_EVENTS.failed, failedEvent);
      throw error;
    } finally {
      if (tempFilePath) {
        await this.tempStorage.cleanup(tempFilePath);
      }
    }
  }
}
