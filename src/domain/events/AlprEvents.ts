import { PlateDetection } from "../entities/PlateDetection.js";

export const ALPR_EVENTS = {
  requested: "alpr.analysis.v1.requested",
  succeeded: "alpr.analysis.v1.succeeded",
  failed: "alpr.analysis.v1.failed"
} as const;

export interface AlprRequestedEvent {
  requestId: string;
  timestamp: string;
}

export interface AlprSucceededEvent {
  requestId: string;
  timestamp: string;
  durationMs: number;
  provider: string;
  detections: PlateDetection[];
}

export interface AlprFailedEvent {
  requestId: string;
  timestamp: string;
  durationMs: number;
  provider: string;
  errorCode: string;
  errorMessage: string;
}
