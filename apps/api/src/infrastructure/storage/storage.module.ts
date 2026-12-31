import { Module } from '@nestjs/common';
import { IMAGE_HASH_PORT } from '../../domain/ports/image-hash.port';
import { STORAGE_SERVICE } from '../../domain/storage.port';
import { ImageHashService } from './image-hash.service';
import { ImageKitStorage } from './imagekit.storage';
import { LocalDiskStorage } from './local-disk.storage';
import { S3Storage } from './s3.storage';

@Module({
  providers: [
    LocalDiskStorage,
    S3Storage,
    ImageKitStorage,
    {
      provide: STORAGE_SERVICE,
      useFactory: (
        local: LocalDiskStorage,
        s3: S3Storage,
        imageKit: ImageKitStorage,
      ) => {
        // Keep automated Jest tests isolated on local disk so test fixtures never pollute production CDN
        if (process.env.JEST_WORKER_ID && process.env.FORCE_REMOTE_STORAGE !== 'true') {
          return local;
        }
        const driver = (process.env.STORAGE_DRIVER || 'local').toLowerCase();
        if (driver === 'imagekit') return imageKit;
        if (driver === 's3') return s3;
        return local;
      },
      inject: [LocalDiskStorage, S3Storage, ImageKitStorage],
    },
    ImageHashService,
    {
      provide: IMAGE_HASH_PORT,
      useExisting: ImageHashService,
    },
  ],
  exports: [STORAGE_SERVICE, ImageHashService, IMAGE_HASH_PORT],
})
export class StorageModule {}
