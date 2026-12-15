import { useEvidence } from '../../services/useEvidence';

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: 'What CoinGecko measures',
    body: [
      'CoinGecko provides market data (price, market capitalisation, trading volume) and, through its on-chain API, DEX pool and token activity such as liquidity and trading volume.',
      'These are indicators of market and ecosystem activity. CoinGecko does not establish how much electricity a network uses or how much carbon it causes.',
    ],
  },
  {
    title: 'What independent sources measure',
    body: [
      'Energy and emissions figures come from separate research: academic studies, research institutions and industry analyses. Each record in ChainLens names its source, publication date, measurement period, unit, methodology and system boundary.',
    ],
  },
  {
    title: 'Why activity does not equal energy use',
    body: [
      'Transaction counts and trading volume do not map directly onto energy consumption. How much energy a network uses depends on its consensus mechanism, hardware, validator set and design. ChainLens therefore never derives energy or emissions from price, volume, market capitalisation, liquidity or transaction counts.',
    ],
  },
  {
    title: 'Why studies disagree',
    body: [
      'Studies use different system boundaries (for example nodes only, or nodes plus supporting hardware), different periods, different assumptions about hardware and electricity mix, and different methods. ChainLens compares two records only when the metric, unit family, boundary and measurement period are compatible, and otherwise explains why the comparison is withheld.',
    ],
  },
  {
    title: 'Evidence classes',
    body: [
      'Verified measurement: directly measured data. Published estimate: a modelled figure from a published study. Derived calculation: computed from sourced inputs with the method stated. Unverified claim: asserted without verifiable support. Missing information: no sourced data. Missing is shown as "Data unavailable" and is never converted to zero.',
    ],
  },
  {
    title: 'What cannot be inferred',
    body: [
      'ChainLens does not provide a single sustainability score or rank networks environmentally. Absence of a record does not imply a network has low or high impact. It means nothing has been sourced yet.',
    ],
  },
];

export function MethodologyPage() {
  const { sources } = useEvidence();
  return (
    <section className="space-y-6">
      <header>
        <h1 className="font-serif text-2xl font-semibold">Methodology & Sources</h1>
        <p className="text-muted">How ChainLens treats data, and what it will not claim.</p>
      </header>
      {SECTIONS.map((s) => (
        <article key={s.title} className="rounded-lg border border-line bg-surface p-4">
          <h2 className="mb-2 font-semibold">{s.title}</h2>
          {s.body.map((p) => (
            <p key={p} className="mb-2 text-muted last:mb-0">{p}</p>
          ))}
        </article>
      ))}
      <article className="rounded-lg border border-line bg-surface p-4">
        <h2 className="mb-2 font-semibold">Registered research sources</h2>
        {sources.length === 0 ? (
          <p className="text-muted">No sources registered yet.</p>
        ) : (
          <ul className="space-y-2">
            {sources.map((s) => (
              <li key={s.id}>
                <a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
                <span className="text-sm text-muted"> · {s.organisation} · published {s.publicationDate}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}
