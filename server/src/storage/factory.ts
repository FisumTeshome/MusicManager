import type { AppConfig } from "../config/env.js";
import { LocalDiskStorageAdapter } from "./local-disk.adapter.js";
import { S3StorageAdapter } from "./s3.adapter.js";
import type { StorageAdapter } from "./storage.interface.js";

export function createStorageAdapter(config: AppConfig): StorageAdapter {
  if (config.storageProvider === "s3") {
    return new S3StorageAdapter({
      endpoint: config.s3.endpoint,
      region: config.s3.region,
      bucket: config.s3.bucket,
      accessKeyId: config.s3.accessKeyId,
      secretAccessKey: config.s3.secretAccessKey,
      publicBaseUrl: config.s3.publicBaseUrl,
      publicApiUrl: config.publicApiUrl,
      forcePathStyle: config.s3.forcePathStyle,
    });
  }

  return new LocalDiskStorageAdapter({
    baseDir: config.uploadDir,
    publicApiUrl: config.publicApiUrl,
    signingSecret: config.uploadSigningSecret,
  });
}
