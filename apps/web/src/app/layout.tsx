import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Hệ thống Cuộc thi Livestream Facebook & TikTok',
  description:
    'Nộp minh chứng phiên LIVE, chấm điểm tự động bằng AI Vision và theo dõi bảng xếp hạng trực tuyến.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFF9F0',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="min-h-screen font-sans text-slate-900">
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
