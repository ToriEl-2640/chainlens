import { Construction } from 'lucide-react';

export function NotBuiltPage({ title, detail }: { title: string; detail: string }) {
  return (
    <section>
      <h1 className="font-serif text-2xl font-semibold">{title}</h1>
      <div className="mt-4 flex items-start gap-2 rounded-lg border border-dashed border-line bg-surface p-6 text-muted">
        <Construction className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>{detail}</p>
      </div>
    </section>
  );
}
