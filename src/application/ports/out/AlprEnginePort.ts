import { PlateDetection } from "../../../domain/entities/PlateDetection.js";

export interface EngineStatus {
  ready: boolean;
  provider: string;
}

export interface AlprEnginePort {
  initialize(): Promise<void>;
  analyze(tempFilePath: string): Promise<PlateDetection[]>;
  getStatus(): EngineStatus;
  shutdown(): Promise<void>;
}
