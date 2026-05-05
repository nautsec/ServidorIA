import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { AlprEnginePort, EngineStatus } from "../../../../application/ports/out/AlprEnginePort.js";
import { PlateDetection } from "../../../../domain/entities/PlateDetection.js";

const execFileAsync = promisify(execFile);

type PythonOkResponse =
  | Array<{
      plateText: string;
      confidence: number;
      bbox: { x: number; y: number; width: number; height: number };
    }>
  | {
      ok: true;
      detections: PlateDetection[];
    };

export class FastAlprPythonAdapter implements AlprEnginePort {
  private ready = true;

  constructor(
    private readonly pythonBin: string,
    private readonly detectorModel: string,
    private readonly ocrModel: string,
    private readonly pythonTimeoutMs: number
  ) {}

  async initialize(): Promise<void> {
    // No-op: el job se ejecuta por request.
    this.ready = true;
  }

  getStatus(): EngineStatus {
    return { ready: this.ready, provider: "python" };
  }

  async analyze(tempFilePath: string): Promise<PlateDetection[]> {
    const scriptPath = resolve(process.cwd(), "scripts/fast_alpr_infer.py");

    const result: any = await execFileAsync(
      this.pythonBin,
      [
        scriptPath,
        `--imagePath=${tempFilePath}`,
        `--detectorModel=${this.detectorModel}`,
        `--ocrModel=${this.ocrModel}`
      ],
      { timeout: this.pythonTimeoutMs, maxBuffer: 20 * 1024 * 1024 }
    );

    const stdout = result?.stdout;
    const stderr = result?.stderr;

    if (stderr && typeof stderr === "string" && stderr.trim()) {
      // fast_alpr suele loguear poco; si aparece ruido, lo dejamos pasar
    }

    const stdoutText = typeof stdout === "string" ? stdout : String(stdout ?? "");
    const parsed = JSON.parse(stdoutText);
    if (Array.isArray(parsed)) {
      return parsed as PlateDetection[];
    }
    if (parsed?.ok && Array.isArray(parsed.detections)) {
      return parsed.detections as PlateDetection[];
    }
    if (parsed?.ok === false && typeof parsed.error === "string") {
      throw new Error(parsed.error);
    }

    throw new Error("Respuesta invalida del motor Python");
  }

  async shutdown(): Promise<void> {
    this.ready = false;
  }
}

