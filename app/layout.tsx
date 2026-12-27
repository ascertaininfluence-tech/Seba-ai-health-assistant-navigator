import type {Metadata} from 'next';
import './globals.css'; // Global styles
import AppErrorBoundary from '../components/AppErrorBoundary';
import { FirebaseAuthProvider } from '../components/FirebaseAuthProvider';

export const metadata: Metadata = {
  title: 'AI HEALTH ASSISTANT',
  description: 'AI-powered clinical decision support and monthly health checkup system with lab report OCR, LOINC/ICD-11 extraction, and bilingual support.',
  openGraph: {
    title: 'AI HEALTH ASSISTANT',
    description: 'AI-powered clinical decision support and monthly health checkup system with lab report OCR, LOINC/ICD-11 extraction, and bilingual support.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI HEALTH ASSISTANT',
    description: 'AI-powered clinical decision support and monthly health checkup system with lab report OCR, LOINC/ICD-11 extraction, and bilingual support.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <AppErrorBoundary>
          <FirebaseAuthProvider>{children}</FirebaseAuthProvider>
        </AppErrorBoundary>
      </body>
    </html>
  );
}
