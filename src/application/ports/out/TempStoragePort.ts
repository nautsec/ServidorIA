export interface TempStoragePort {
  saveFromBase64(base64: string): Promise<string>;
  cleanup(path: string): Promise<void>;
}
