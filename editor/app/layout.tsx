import type { Metadata, Viewport } from 'next';
import ZoomGuard from '@/components/zoom-guard';
import './globals.css';
const origin = 'https://mobile-plusplus-deuteridayo.smrf-hnhn.chatgpt.site';
const title = 'mobile++ — ブラウザ内C++エディタ';
const description =
  'スマホでC++を書いて実行。C++23・AtCoder Library対応。コードと標準入力をサーバーへ送信せず、ブラウザ内でコンパイル・実行します。';
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
};
export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title,
  description,
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'mobile++',
  },
  icons: { icon: '/favicon.svg?v=2' },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja" className="dark">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <ZoomGuard />
        {children}
      </body>
    </html>
  );
}
