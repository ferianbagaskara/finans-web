import { FinansLogo } from './components/Logo';

export function App() {
  return (
    <main className="min-h-screen bg-canvas p-6 text-ink-primary">
      <div className="mx-auto max-w-[1280px]">
        <header className="flex items-center justify-between py-4">
          <FinansLogo />
        </header>
      </div>
    </main>
  );
}
