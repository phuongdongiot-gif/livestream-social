import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Hệ thống Cuộc thi Livestream Facebook & TikTok',
    short_name: 'Livestream',
    description:
      'Nộp minh chứng phiên LIVE, chấm điểm tự động bằng AI Vision và theo dõi bảng xếp hạng trực tuyến.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFF9F0',
    theme_color: '#FFA928',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
