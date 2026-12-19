import Image from 'next/image';

export default function Home() {
  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 bg-hero px-4 py-3 text-white">
        <Image src="/logo.svg" alt="" width={36} height={36} priority />
        <h1 className="font-display text-3xl tracking-wide">Grafo do Multiverso</h1>
      </header>
      <main className="halftone grid flex-1 place-items-center p-6 text-center">
        <p className="max-w-md text-lg text-muted">
          O grafo está em construção. Os dados já estão em <a className="font-semibold text-hero underline" href="/graph.json">/graph.json</a>.
        </p>
      </main>
    </div>
  );
}
