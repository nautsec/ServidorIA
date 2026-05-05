import { AlprEnginePort } from "../ports/out/AlprEnginePort.js";
import { MetricsPort } from "../ports/out/MetricsPort.js";

export class GetHealthUseCase {
  constructor(
    private readonly engine: AlprEnginePort,
    private readonly metrics: MetricsPort
  ) {}

  execute() {
    const status = this.engine.getStatus();
    const metrics = this.metrics.snapshot();

    return {
      status: status.ready ? "online" : "degraded",
      engineReady: status.ready,
      provider: status.provider,
      metrics
    };
  }
}
