import { DuplicatePhashCheckResult } from '../phash.util';

export const IMAGE_HASH_PORT = Symbol('IMAGE_HASH_PORT');

export interface SanitizedImageResult {
  buffer: Buffer;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface ImageHashPort {
  validateAndSanitizeImage(buffer: Buffer): Promise<SanitizedImageResult>;
  computeDHash(buffer: Buffer): Promise<string>;
  hammingDistance(hashA: string, hashB: string): number;
  findDuplicate(
    candidateHash: string,
    existingHashes: string[],
    maxDistance?: number,
  ): DuplicatePhashCheckResult;
}
