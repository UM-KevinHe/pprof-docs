import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/newsreader/standard.css';
import '@fontsource-variable/newsreader/standard-italic.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/400-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/stix-two-math/400.css';
import '@/styles/base.css';
import '@/styles/components.css';
import '@/styles/pages.css';
import '@/styles/hubs.css';
import '@/styles/scaffold.css';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { LensProvider } from '@/components/LensProvider';

export const metadata: Metadata = {
  title: 'pprof: statistical computing for provider profiling',
  description: 'Models, lessons, algorithms, packages for R, Python and Spark, and the evidence that their numbers are right.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// Set the language lens and theme before first paint, so remembered choices never flash.
const boot = "try{var d=document.documentElement,l=localStorage.getItem('pprof-lens');d.dataset.lens=(l==='r'||l==='python'||l==='spark')?l:'python';var t=localStorage.getItem('pprof-theme');if(t==='light'||t==='dark')d.setAttribute('data-theme',t)}catch(e){document.documentElement.dataset.lens='python'}";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-lens="python" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: boot }} /></head>
      <body>
        <LensProvider>
          <Header />
          <main id="main" data-pagefind-body>{children}</main>
          <Footer />
        </LensProvider>
      </body>
    </html>
  );
}
