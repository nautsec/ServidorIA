import { MetricsPort, MetricsSnapshot } from "../../../../application/ports/out/MetricsPort.js";

export class InMemoryMetricsAdapter implements MetricsPort {
  private requestsTotal = 0;
  private requestsOk = 0;
  private requestsError = 0;

  incTotal(): void {
    this.requestsTotal += 1;
  }

  incOk(): void {
    this.requestsOk += 1;
  }

  incError(): void {
    this.requestsError += 1;
  }

  snapshot(): MetricsSnapshot {
    return {
      requestsTotal: this.requestsTotal,
      requestsOk: this.requestsOk,
      requestsError: this.requestsError
    };
  }
}
