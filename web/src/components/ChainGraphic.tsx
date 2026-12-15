/** Decorative blockchain motif: a hash chain of linked blocks over a node network. Purely illustrative, no data. */
export function ChainGraphic({ className = '' }: { className?: string }) {
  const nodes: Array<[number, number]> = [[30, 30], [110, 18], [190, 40], [270, 14], [350, 36], [430, 20], [60, 190], [150, 200], [250, 188], [340, 204], [440, 186]];
  const links: Array<[number, number]> = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [6, 7], [7, 8], [8, 9], [9, 10], [2, 8], [4, 9]];
  const blocks = [28, 138, 248, 358];
  return (
    <svg viewBox="0 0 480 220" role="presentation" aria-hidden="true" className={`cl-anim ${className}`} fill="none" stroke="currentColor">
      <g strokeWidth="1" opacity="0.25">
        {links.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} />
        ))}
      </g>
      {nodes.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.5" fill="currentColor" stroke="none" className="cl-node" style={{ animationDelay: `${(i % 6) * 0.45}s` }} />
      ))}

      {blocks.map((x, i) => (
        <g key={x} className="cl-float" style={{ animationDelay: `${i * 0.5}s` }}>
          <rect x={x} y="78" width="78" height="62" rx="9" fill="currentColor" fillOpacity="0.1" strokeWidth="1.5" />
          <rect x={x + 10} y="90" width="58" height="5" rx="2.5" fill="currentColor" stroke="none" opacity="0.7" />
          <rect x={x + 10} y="103" width="40" height="5" rx="2.5" fill="currentColor" stroke="none" opacity="0.45" />
          <rect x={x + 10} y="116" width="50" height="5" rx="2.5" fill="currentColor" stroke="none" opacity="0.3" />
          <circle cx={x + 62} cy="124" r="4" fill="currentColor" stroke="none" opacity="0.8" />
        </g>
      ))}

      {blocks.slice(0, -1).map((x) => (
        <line key={`l${x}`} x1={x + 78} y1="109" x2={x + 110} y2="109" strokeWidth="2" strokeDasharray="5 5" className="cl-flow" />
      ))}
      <line x1="436" y1="109" x2="448" y2="109" strokeWidth="2" strokeDasharray="5 5" className="cl-flow" />
      <rect x="448" y="78" width="26" height="62" rx="9" strokeWidth="1.5" strokeDasharray="4 4" className="cl-ghost" />
    </svg>
  );
}

/** Thin row of linked blocks used as a section ornament. */
export function ChainDivider() {
  return (
    <svg viewBox="0 0 200 12" aria-hidden="true" role="presentation" className="cl-anim my-2 block h-3 w-40 text-accent" fill="none" stroke="currentColor">
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={4 + i * 48} y="1" width="14" height="10" rx="3" strokeWidth="1.5" className={i === 3 ? 'cl-ghost' : ''} />
          {i < 3 ? <line x1={20 + i * 48} y1="6" x2={50 + i * 48} y2="6" strokeWidth="1.5" strokeDasharray="3 3" className="cl-flow" /> : null}
        </g>
      ))}
    </svg>
  );
}
