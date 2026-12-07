import { useEffect } from 'react';
import { VeriFiProvider, useVeriFi } from './lib/store';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { LandingPage } from './components/LandingPage';
import { AppShell } from './components/AppShell';
import { isRecoverableWalletExtensionRejection } from './utils/walletErrors';

function VeriFiRoot() {
  const { authMode } = useVeriFi();
  return (
    <>
      {authMode === 'unauthenticated' ? <LandingPage /> : <AppShell />}
      <ToastContainer />
    </>
  );
}

export default function App() {
  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (isRecoverableWalletExtensionRejection(event.reason)) {
        event.preventDefault();
      }
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  return (
    <ErrorBoundary>
      <VeriFiProvider>
        <VeriFiRoot />
      </VeriFiProvider>
    </ErrorBoundary>
  );
}
