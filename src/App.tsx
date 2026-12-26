import { AcademicProvider } from './context/AcademicContext';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <AcademicProvider>
        <AppShell />
      </AcademicProvider>
    </ErrorBoundary>
  );
}
