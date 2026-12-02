import type { Metadata, Viewport } from 'next';
import { AppProvider } from '@/components/AppProvider';
import { DemoBanner } from '@/components/DemoBanner';
import { TopBar } from '@/components/TopBar';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://verilens-main.vercel.app'),
  title: 'VeriLens — 인간 직관 기반 AI 진위 판별',
  description: '검증된 인간의 직관으로 AI 합성물과 딥페이크를 가려내고 Pi 로 보상받는 크라우드 판별 플랫폼',
  applicationName: 'VeriLens',
  openGraph: {
    title: 'VeriLens — Real or AI? 5초 실사 판별',
    description: '둘 중 진짜는? 10명의 인간 직관으로 AI 가짜와 스미싱을 가려내고 Pi 보상을 받으세요.',
    images: [{ url: '/og-preview.png', width: 1200, height: 630, alt: 'VeriLens Real vs AI Photo Challenge' }],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VeriLens — Real or AI? 5초 실사 판별',
    description: '둘 중 진짜는? 10명의 인간 직관으로 AI 가짜와 스미싱을 가려내고 Pi 보상을 받으세요.',
    images: ['/og-preview.png'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#703C90',
};

/**
 * Pi SDK(pi-sdk.js)는 lib/piSdk.ts 의 loadPiSdk() 가 Pi 환경에서만 동적으로 로드합니다.
 * (일반 웹 데모 시 불필요한 외부 스크립트 로드를 피하기 위함)
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="font-sans antialiased">
        <AppProvider>
          <DemoBanner />
          <TopBar />
          <main className="mx-auto max-w-md px-4 pb-20 pt-3">{children}</main>
        </AppProvider>
      </body>
    </html>
  );
}
