import sharp from 'sharp';
import {
  computeDHashFromGrayscalePixels,
  findDuplicatePhash,
  hammingDistanceHex,
} from './phash.util';
import { ImageHashService } from '../infrastructure/storage/image-hash.service';

describe('pHash / dHash & Hamming Distance', () => {
  const hashService = new ImageHashService();

  it('13. computes deterministic 16-char hex dHash from 9x8 grayscale pixels', () => {
    const pixels = new Uint8Array(72);
    // Strict decreasing gradient left-to-right => every bit is 1 => ffffffffffffffff
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 9; col++) {
        pixels[row * 9 + col] = 255 - col * 20;
      }
    }
    expect(computeDHashFromGrayscalePixels(pixels)).toBe('ffffffffffffffff');
  });

  it('14. computes exact Hamming distance between 64-bit hex strings', () => {
    expect(hammingDistanceHex('0000000000000000', '0000000000000000')).toBe(0);
    expect(hammingDistanceHex('0000000000000000', '000000000000001f')).toBe(5);
    expect(hammingDistanceHex('0000000000000000', '000000000000003f')).toBe(6);
    expect(hammingDistanceHex('0000000000000000', 'ffffffffffffffff')).toBe(64);
  });

  it('15. detects duplicate pHash when Hamming distance <= 5 and ignores > 5', () => {
    const existing = ['0000000000000000', 'aaaaaaaaaaaaaaaa'];

    const dup5 = findDuplicatePhash('000000000000001f', existing, 5);
    expect(dup5.isDuplicate).toBe(true);
    expect(dup5.distance).toBe(5);
    expect(dup5.matchedHash).toBe('0000000000000000');

    const nonDup6 = findDuplicatePhash('000000000000003f', existing, 5);
    expect(nonDup6.isDuplicate).toBe(false);
    expect(nonDup6.matchedHash).toBeNull();
  });

  it('16. produces identical or near-identical dHash via sharp after minor JPEG recompression', async () => {
    // Create a structured synthetic 128x128 image
    const raw = Buffer.alloc(128 * 128 * 3);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const idx = (y * 128 + x) * 3;
        raw[idx] = Math.floor((x / 128) * 255);
        raw[idx + 1] = Math.floor((y / 128) * 255);
        raw[idx + 2] = ((x ^ y) & 0xff);
      }
    }

    const pngBuf = await sharp(raw, { raw: { width: 128, height: 128, channels: 3 } })
      .png()
      .toBuffer();
    const jpgBuf = await sharp(raw, { raw: { width: 128, height: 128, channels: 3 } })
      .jpeg({ quality: 80 })
      .toBuffer();

    const hashPng = await hashService.computeDHash(pngBuf);
    const hashJpg = await hashService.computeDHash(jpgBuf);

    expect(hashPng).toMatch(/^[0-9a-f]{16}$/);
    expect(hashService.hammingDistance(hashPng, hashJpg)).toBeLessThanOrEqual(5);
  });
});
