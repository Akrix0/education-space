import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { prisma } from '../lib/prisma';

export interface StorageProvider {
  save(buffer: Buffer, originalName: string, mimeType: string): Promise<string>;
  get(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}

function buildStorageKey(originalName: string): string {
  const safeBase = path
    .basename(originalName)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  return `${crypto.randomUUID()}-${safeBase || 'file'}`;
}

class LocalStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(uploadDir: string) {
    this.baseDir = path.resolve(uploadDir);
  }

  private resolveKeyPath(storageKey: string): string {
    const normalized = path.basename(storageKey);
    return path.join(this.baseDir, normalized);
  }

  async save(buffer: Buffer, originalName: string): Promise<string> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const key = buildStorageKey(originalName);
    await fs.writeFile(this.resolveKeyPath(key), buffer);
    return key;
  }

  async get(storageKey: string): Promise<Buffer> {
    return fs.readFile(this.resolveKeyPath(storageKey));
  }

  async delete(storageKey: string): Promise<void> {
    try {
      await fs.unlink(this.resolveKeyPath(storageKey));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }
}

class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: {
    endpoint?: string;
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
  }) {
    this.bucket = config.bucket;
    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint || undefined,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: Boolean(config.endpoint),
    });
  }

  async save(buffer: Buffer, originalName: string, mimeType: string): Promise<string> {
    const key = buildStorageKey(originalName);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType || 'application/octet-stream',
      }),
    );
    return key;
  }

  async get(storageKey: string): Promise<Buffer> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      }),
    );

    if (!response.Body) {
      throw new Error('Порожня відповідь від S3/R2 сховища');
    }

    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async delete(storageKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      }),
    );
  }
}

class DatabaseStorageProvider implements StorageProvider {
  async save(buffer: Buffer, originalName: string, mimeType: string): Promise<string> {
    const key = buildStorageKey(originalName);
    await prisma.storedFile.create({
      data: {
        key,
        data: new Uint8Array(buffer),
        mimeType: mimeType || 'application/octet-stream',
      },
    });
    return key;
  }

  async get(storageKey: string): Promise<Buffer> {
    const record = await prisma.storedFile.findUnique({
      where: { key: storageKey },
      select: { data: true },
    });

    if (!record) {
      throw new Error('Файл не знайдено у сховищі бази даних.');
    }

    return Buffer.from(record.data);
  }

  async delete(storageKey: string): Promise<void> {
    await prisma.storedFile.deleteMany({
      where: { key: storageKey },
    });
  }
}

const activeStorageProviderName = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();

const parsedMaxMb = Number(process.env.MAX_UPLOAD_MB);
export const maxUploadMb =
  Number.isFinite(parsedMaxMb) && parsedMaxMb > 0
    ? parsedMaxMb
    : activeStorageProviderName === 'db'
      ? 10
      : 50;

export const maxUploadFileSizeBytes = maxUploadMb * 1024 * 1024;

function createStorageProvider(): StorageProvider {
  const provider = activeStorageProviderName;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (provider === 'db') {
    return new DatabaseStorageProvider();
  }

  if (provider === 's3' && bucket && accessKeyId && secretAccessKey) {
    return new S3StorageProvider({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION || 'auto',
      bucket,
      accessKeyId,
      secretAccessKey,
    });
  }

  return new LocalStorageProvider(process.env.UPLOAD_DIR || './uploads');
}

export const storageService: StorageProvider = createStorageProvider();
