export class ImagePayload {
  public readonly base64: string;

  constructor(base64: string) {
    if (!base64 || typeof base64 !== "string") {
      throw new Error("image_base64 es requerido");
    }

    const clean = base64.split(",").pop() ?? "";
    if (!clean.trim()) {
      throw new Error("image_base64 no puede estar vacio");
    }

    this.base64 = clean;
  }
}
