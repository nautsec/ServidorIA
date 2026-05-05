export interface MetricsSnapshot {
  requestsTotal: number;
  requestsOk: number;
  requestsError: number;
}

export interface MetricsPort {
  incTotal(): void;
  incOk(): void;
  incError(): void;
  snapshot(): MetricsSnapshot;
}
