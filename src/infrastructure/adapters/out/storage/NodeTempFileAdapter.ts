import { promises as fs } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { TempStoragePort } from "../../../../application/ports/out/TempStoragePort.js";

export class NodeTempFileAdapter implements TempStoragePort {
  constructor(private readonly maxImageBytes: number) {}

  async saveFromBase64(base64: string): Promise<string> {
    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length) throw new Error("Imagen vacia");
    if (buffer.length > this.maxImageBytes) {
      throw new Error("Imagen excede el tamaño permitido");
    }

    const path = join(tmpdir(), `alpr_${randomUUID()}.jpg`);
    await fs.writeFile(path, buffer);
    return path;
  }

  async cleanup(path: string): Promise<void> {
    try {
      await fs.unlink(path);
    } catch {
      // No-op: el archivo pudo haber sido removido previamente.
    }
  }
}
