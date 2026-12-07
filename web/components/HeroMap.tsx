const NODES = [
  { n: "Canada", x: 120, y: 118, ly: -16 }, { n: "United States", x: 150, y: 178, ly: 28 },
  { n: "United Kingdom", x: 285, y: 98, ly: -16 }, { n: "Dubai", x: 374, y: 208, ly: 30 }, { n: "Singapore", x: 520, y: 272, ly: 30 },
];
const HUB = { x: 450, y: 180 };
const label = { paintOrder: "stroke", stroke: "#0B1F3A", strokeWidth: 4 } as const;
/** Original drawing of alumni chapter regions linked to India. Not to scale. */
export default function HeroMap() {
  return (
    <svg viewBox="0 0 600 360" role="img" aria-label="IIFT alumni chapter regions linked to India: Canada, United States, United Kingdom, Dubai and Singapore, with six chapters in India">
      <defs><radialGradient id="glow" cx="75%" cy="50%" r="55%"><stop offset="0" stopColor="#1B3F86" /><stop offset="1" stopColor="#0B1F3A" /></radialGradient></defs>
      <rect width="600" height="360" rx="18" fill="url(#glow)" />
      {[60, 120, 180, 240, 300].map(y => <path key={y} d={`M20 ${y}Q300 ${y - 26} 580 ${y}`} fill="none" stroke="#213A66" />)}
      {[100, 200, 300, 400, 500].map(x => <path key={x} d={`M${x} 20Q${x + (x - 300) * .15} 180 ${x} 340`} fill="none" stroke="#213A66" />)}
      {NODES.map(n => { const mx = (n.x + HUB.x) / 2, my = Math.min(n.y, HUB.y) - 70 - Math.abs(n.x - HUB.x) * .12; return <path key={n.n} className="arc" d={`M${HUB.x} ${HUB.y}Q${mx} ${my} ${n.x} ${n.y}`} />; })}
      {NODES.map(n => (
        <g key={n.n}><circle cx={n.x} cy={n.y} r="13" fill="#142C55" /><circle cx={n.x} cy={n.y} r="6" fill="#7AA2FF" />
          <text x={n.x} y={n.y + n.ly} textAnchor="middle" fontSize="14" fontWeight="600" fill="#FFFFFF" style={label}>{n.n}</text></g>
      ))}
      <circle cx={HUB.x + 3} cy={HUB.y + 15} r="44" fill="#C9A24A" opacity=".12" />
      {[[440, 168], [436, 196], [462, 188], [452, 212], [468, 204], [446, 222]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" fill="#FFFFFF" />)}
      <path d={`M${HUB.x} ${HUB.y - 28}l20 16-20 30-20-30z`} fill="#C9A24A" />
      <text x={HUB.x + 8} y={HUB.y + 66} textAnchor="middle" fontSize="14" fontWeight="700" fill="#C9A24A" style={label}>India · 6 chapters</text>
    </svg>
  );
}
