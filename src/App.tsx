import React, { Suspense, lazy } from 'react';
import { CesareeConciergeWidget } from './components/CesareeConciergeWidget';
import { Footer } from './components/Footer';
import { HeritageEntranceIntro } from './components/HeritageEntranceIntro';
import { MobileStickyBar } from './components/MobileStickyBar';
import { Navbar } from './components/Navbar';
import { ReadingProgressBar } from './components/ReadingProgressBar';
import { SeoHead } from './components/SeoHead';
import { LocaleProvider, useLocale } from './context/LocaleContext';
import { PublicSiteProvider } from './context/PublicSiteContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { SiteControlProvider } from './context/SiteControlContext';
import { ThemeProvider } from './context/ThemeContext';
import { BookingPage } from './pages/BookingPage';
import { ContactPage } from './pages/ContactPage';
import { DiningPage } from './pages/DiningPage';
import { EventsPage } from './pages/EventsPage';
import { GalleryPage } from './pages/GalleryPage';
import { HeritagePage } from './pages/HeritagePage';
import { HomePage } from './pages/HomePage';
import { PoliciesPage } from './pages/PoliciesPage';
import { RoomDetailPage } from './pages/RoomDetailPage';
import { RoomsPage } from './pages/RoomsPage';

const CesareeAdminApp = lazy(() =>
  import('./admin/CesareeAdminApp').then((m) => ({ default: m.CesareeAdminApp }))
);

function ActivePublicRoute() {
  const { pathname } = useRouter();

  if (pathname === '/') return <HomePage />;
  if (pathname === '/heritage' || pathname === '/histoire') return <HeritagePage />;
  if (pathname === '/rooms' || pathname === '/chambres') return <RoomsPage />;
  if (pathname.startsWith('/rooms/')) {
    return <RoomDetailPage slug={pathname.replace('/rooms/', '')} />;
  }
  if (pathname === '/dining' || pathname === '/restaurant') return <DiningPage />;
  if (pathname === '/events' || pathname === '/evenements') return <EventsPage />;
  if (pathname === '/gallery' || pathname === '/galerie') return <GalleryPage />;
  if (pathname === '/booking' || pathname === '/reserver') return <BookingPage />;
  if (pathname === '/contact') return <ContactPage />;
  if (pathname === '/policies' || pathname === '/mentions') return <PoliciesPage />;

  return <HomePage />;
}

function AppShell() {
  const { pathname, navigate } = useRouter();
  const { t } = useLocale();

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0F1914] text-[#F6F2EA] flex items-center justify-center text-sm font-serif">
            Chargement du portail exécutif Hôtel Césarée…
          </div>
        }
      >
        <CesareeAdminApp onBackToSite={() => navigate('/')} />
      </Suspense>
    );
  }

  return (
    <PublicSiteProvider>
      <SiteControlProvider>
        <HeritageEntranceIntro />
        <SeoHead />
        <ReadingProgressBar />
        <div className="min-h-screen flex flex-col bg-stone-canvas text-iron-ink transition-colors duration-200">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[120] focus:px-4 focus:py-2 focus:bg-[#18271F] focus:text-[#F6F2EA] focus:border focus:border-[#D9B66B] focus:text-sm"
          >
            {t.nav.skipToContent}
          </a>
          <Navbar />
          <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
            <ActivePublicRoute />
          </main>
          <Footer />
          <MobileStickyBar />
          <CesareeConciergeWidget />
        </div>
      </SiteControlProvider>
    </PublicSiteProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <RouterProvider>
          <AppShell />
        </RouterProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
