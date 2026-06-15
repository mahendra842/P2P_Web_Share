import CryptoJS from "crypto-js";

/**
 * File transfer configuration
 */
const CHUNK_SIZE = 64 * 1024; // 64 KB chunks for optimal WebRTC performance
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB limit

/**
 * File metadata structure
 */
export interface FileMetadata {
  name: string;
  size: number;
  type: string;
  lastModified: number;
  hash: string;
}

/**
 * Chunk structure for transfer
 */
interface FileChunk {
  id: number;
  total: number;
  data: ArrayBuffer;
  hash: string; // Hash of this chunk for verification
}

/**
 * File transfer service
 * Handles file reading, chunking, hashing, and reassembly
 */
export class FileTransferService {
  /**
   * Validate file size
   */
  static validateFileSize(file: File): boolean {
    return file.size <= MAX_FILE_SIZE;
  }

  /**
   * Get file size limit in MB
   */
  static getFileSizeLimit(): number {
    return MAX_FILE_SIZE / (1024 * 1024);
  }

  /**
   * Generate SHA-256 hash of a file
   */
  static async generateFileHash(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (event) => {
        try {
          const arrayBuffer = event.target?.result as ArrayBuffer;
          const wordArray = CryptoJS.lib.WordArray.create(
            new Uint8Array(arrayBuffer)
          );
          const hash = CryptoJS.SHA256(wordArray).toString();
          resolve(hash);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => {
        reject(new Error("Failed to read file"));
      };

      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Generate hash for a chunk
   */
  static generateChunkHash(data: ArrayBuffer): string {
    const wordArray = CryptoJS.lib.WordArray.create(new Uint8Array(data));
    return CryptoJS.SHA256(wordArray).toString();
  }

  /**
   * Read file and generate chunks
   * Returns an async generator that yields chunks one by one
   */
  static async *readFileInChunks(
    file: File
  ): AsyncGenerator<FileChunk, void, unknown> {
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    const reader = new FileReader();

    for (let chunkId = 0; chunkId < totalChunks; chunkId++) {
      const start = chunkId * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const blob = file.slice(start, end);

      const chunkData = await new Promise<ArrayBuffer>((resolve, reject) => {
        reader.onload = (event) => {
          resolve(event.target?.result as ArrayBuffer);
        };
        reader.onerror = () => {
          reject(new Error(`Failed to read chunk ${chunkId}`));
        };
        reader.readAsArrayBuffer(blob);
      });

      const chunkHash = this.generateChunkHash(chunkData);

      yield {
        id: chunkId,
        total: totalChunks,
        data: chunkData,
        hash: chunkHash,
      };
    }
  }

  /**
   * Reassemble chunks into a file
   */
  static reassembleChunks(chunks: ArrayBuffer[]): Blob {
    return new Blob(chunks, { type: "application/octet-stream" });
  }

  /**
   * Verify file hash
   */
  static async verifyFileHash(
    file: Blob,
    expectedHash: string
  ): Promise<boolean> {
    const actualHash = await this.generateFileHashFromBlob(file);
    return actualHash === expectedHash;
  }

  /**
   * Generate hash from a Blob
   */
  static async generateFileHashFromBlob(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (event) => {
        try {
          const arrayBuffer = event.target?.result as ArrayBuffer;
          const wordArray = CryptoJS.lib.WordArray.create(
            new Uint8Array(arrayBuffer)
          );
          const hash = CryptoJS.SHA256(wordArray).toString();
          resolve(hash);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => {
        reject(new Error("Failed to read blob"));
      };

      reader.readAsArrayBuffer(blob);
    });
  }

  /**
   * Format file size for display
   */
  static formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 B";

    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  /**
   * Format transfer speed
   */
  static formatTransferSpeed(bytesPerSecond: number): string {
    return this.formatFileSize(bytesPerSecond) + "/s";
  }

  /**
   * Calculate remaining time
   */
  static calculateRemainingTime(
    remainingBytes: number,
    bytesPerSecond: number
  ): string {
    if (bytesPerSecond === 0) return "Calculating...";

    const seconds = Math.ceil(remainingBytes / bytesPerSecond);

    if (seconds < 60) {
      return `${seconds}s`;
    }

    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${minutes}m ${secs}s`;
  }

  /**
   * Get chunk size
   */
  static getChunkSize(): number {
    return CHUNK_SIZE;
  }
}

export { CHUNK_SIZE, MAX_FILE_SIZE };
