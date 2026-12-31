import { PHASH_MAX_HAMMING_DISTANCE } from 'shared';

const HEX_16_REGEX = /^[0-9a-fA-F]{16}$/;

/**
 * Computes a 64-bit difference hash (dHash) as a 16-char lowercase hex string
 * from a 9x8 (72-byte) row-major grayscale pixel buffer.
 */
export function computeDHashFromGrayscalePixels(pixels: Uint8Array): string {
  if (pixels.length !== 72) {
    throw new Error(`Expected 72 grayscale pixels (9x8), received ${pixels.length}`);
  }

  let hash = 0n;
  for (let row = 0; row < 8; row++) {
    const rowOffset = row * 9;
    for (let col = 0; col < 8; col++) {
      const left = pixels[rowOffset + col];
      const right = pixels[rowOffset + col + 1];
      hash = (hash << 1n) | (left > right ? 1n : 0n);
    }
  }

  return hash.toString(16).padStart(16, '0');
}

/**
 * Computes the Hamming distance between two 64-bit hex dHash strings.
 */
export function hammingDistanceHex(hashA: string, hashB: string): number {
  if (!HEX_16_REGEX.test(hashA) || !HEX_16_REGEX.test(hashB)) {
    throw new Error('Invalid 64-bit hex hash format (expected 16 hex characters)');
  }

  let xor = BigInt(`0x${hashA}`) ^ BigInt(`0x${hashB}`);
  let distance = 0;
  while (xor > 0n) {
    xor &= xor - 1n;
    distance++;
  }
  return distance;
}

export interface DuplicatePhashCheckResult {
  isDuplicate: boolean;
  matchedHash: string | null;
  distance: number | null;
}

export function findDuplicatePhash(
  candidateHash: string,
  existingHashes: string[],
  maxDistance = PHASH_MAX_HAMMING_DISTANCE,
): DuplicatePhashCheckResult {
  let bestDistance: number | null = null;
  let matchedHash: string | null = null;

  for (const existing of existingHashes) {
    if (!HEX_16_REGEX.test(existing)) continue;
    const dist = hammingDistanceHex(candidateHash, existing);
    if (dist <= maxDistance && (bestDistance === null || dist < bestDistance)) {
      bestDistance = dist;
      matchedHash = existing;
    }
  }

  return {
    isDuplicate: matchedHash !== null,
    matchedHash,
    distance: bestDistance,
  };
}
