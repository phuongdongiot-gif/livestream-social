import { BadRequestException, Injectable } from '@nestjs/common';
import sharp, { Metadata } from 'sharp';
import {
  computeDHashFromGrayscalePixels,
  DuplicatePhashCheckResult,
  findDuplicatePhash,
  hammingDistanceHex,
} from '../../domain/phash.util';
import {
  ImageHashPort,
  SanitizedImageResult,
} from '../../domain/ports/image-hash.port';

const MAX_INPUT_PIXELS = 64_000_000; // 8000x8000 max to prevent decompression bombs

// Bound libvips thread/memory usage so simultaneous proof uploads stay smooth on local hardware
sharp.concurrency(Math.max(1, Number(process.env.SHARP_CONCURRENCY || 2)));
sharp.cache({ memory: 64, files: 10, items: 50 });

@Injectable()
export class ImageHashService implements ImageHashPort {
  /**
   * Verifies real image binary magic bytes via sharp (ignoring spoofed Content-Type headers),
   * enforces max pixel count, and re-encodes cleanly to strip EXIF/metadata.
   */
  async validateAndSanitizeImage(buffer: Buffer): Promise<SanitizedImageResult> {
    let meta: Metadata;
    try {
      meta = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    } catch {
      throw new BadRequestException(
        'Tệp tải lên không phải là ảnh hợp lệ (chỉ hỗ trợ JPG, PNG hoặc WebP).',
      );
    }

    const pipeline = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();

    if (meta.format === 'jpeg') {
      const sanitized = await pipeline.jpeg({ quality: 92 }).toBuffer();
      return { buffer: sanitized, mimeType: 'image/jpeg' };
    }
    if (meta.format === 'png') {
      const sanitized = await pipeline.png({ compressionLevel: 6 }).toBuffer();
      return { buffer: sanitized, mimeType: 'image/png' };
    }
    if (meta.format === 'webp') {
      const sanitized = await pipeline.webp({ quality: 90 }).toBuffer();
      return { buffer: sanitized, mimeType: 'image/webp' };
    }

    throw new BadRequestException(
      'Định dạng ảnh không được hỗ trợ. Vui lòng dùng ảnh JPG, PNG hoặc WebP thật.',
    );
  }

  /**
   * Resizes the image to 9x8 grayscale using sharp and computes a 64-bit dHash (16 hex chars).
   */
  async computeDHash(buffer: Buffer): Promise<string> {
    const rawPixels = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS })
      .resize(9, 8, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer();

    return computeDHashFromGrayscalePixels(rawPixels);
  }

  hammingDistance(hashA: string, hashB: string): number {
    return hammingDistanceHex(hashA, hashB);
  }

  findDuplicate(
    candidateHash: string,
    existingHashes: string[],
    maxDistance?: number,
  ): DuplicatePhashCheckResult {
    return findDuplicatePhash(candidateHash, existingHashes, maxDistance);
  }
}
