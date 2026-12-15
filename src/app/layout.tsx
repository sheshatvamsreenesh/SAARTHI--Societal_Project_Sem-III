import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { SaarthiWorkspaceProvider } from '../context/SaarthiWorkspaceContext';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
});

const FAVICON_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36' fill='none'%3E%3Crect width='36' height='36' rx='8' fill='%230788F9'/%3E%3Cpath d='M18 7L27 25.5L18 21.2L9 25.5L18 7Z' fill='%23FFFFFF'/%3E%3Ccircle cx='18' cy='15.5' r='2.3' fill='%230788F9'/%3E%3C/svg%3E";

export const metadata: Metadata = {
  title: {
    default: 'SAARTHI — Career Guidance & Candidate Skill Verification Platform',
    template: '%s | SAARTHI',
  },
  description:
    'Discover meaningful opportunities, evaluate your skills, and take confident steps towards your career with SAARTHI.',
  openGraph: {
    title: 'SAARTHI — Career Guidance & Candidate Skill Verification Platform',
    description: 'Discover opportunities. Verify your skills. Prepare for your career.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
  icons: {
    icon: [{ url: FAVICON_SVG, type: 'image/svg+xml' }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#F5F8FB] text-[#101820] antialiased selection:bg-[#0788F9]/15 selection:text-[#0788F9]">
        <SaarthiWorkspaceProvider>{children}</SaarthiWorkspaceProvider>
      </body>
    </html>
  );
}
