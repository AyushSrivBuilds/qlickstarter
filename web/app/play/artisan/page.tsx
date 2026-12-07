"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession, isMember } from "@/lib/session";

const C = 260, R = 240, IR = 70;
// Sublime shades around the wheel: navy through royal blue to sky and back.
const shade = (i: number, n: number) => { const t = Math.sin((i / n) * Math.PI); return `hsl(${222 - t * 18} ${62 + t * 18}% ${18 + t * 40}%)`; };
const pt = (a: number, r: number) => [C + r * Math.sin(a), C - r * Math.cos(a)];

export default function Artisan() {
  const { me } = useSession();
  const [cl, setCl] = useState<any[]>([]); const [sel, setSel] = useState<number | null>(null);
  const [rot, setRot] = useState(0); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { api("/play/artisan-wheel").then(setCl).catch(() => {}); }, []);
  useEffect(() => { if (isMember(me)) api("/play/today").then(t => { const i = t.artisan_wheel.index; if (i !== null && i !== undefined) { setSel(i); setRot(-(i + .5) * 360 / 16); } }).catch(() => {}); }, [me]);
  const n = cl.length || 16, step = 2 * Math.PI / n;
  const spin = async () => {
    setErr(""); setBusy(true);
    try {
      const r = await api("/play/artisan-wheel/spin", { method: "POST" });
      const target = -(r.index + .5) * 360 / n;
      setRot(cur => cur - (((cur - target) % 360) + 360) % 360 - 360 * 5);
      setTimeout(() => { setSel(r.index); setBusy(false); setMsg(r.again ? "You've already spun today. Here's today's cluster." : `+${r.points} Q Points. Meet the makers of ${r.cluster.craft}.`); }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 4300);
    } catch (x: any) { setErr(x.message); setBusy(false); }
  };
  const c = sel !== null ? cl[sel] : null;
  return (
    <section className="wrap band">
      <div className="head"><div><p className="meta"><Link href="/play">Rewards and Play</Link></p><h1>Artisan cluster wheel</h1>
        <p>Sixteen Indian craft clusters with a Geographical Indication. Spin for today's cluster, or tap any segment to explore. Gift its craft through Q Cart, or bring a maker's enterprise onto QlickStarter.</p></div></div>
      <div className="cols" style={{ alignItems: "center" }}>
        <div className="wheelbox">
          <svg viewBox="0 0 520 540" role="group" aria-label="Artisan cluster wheel">
            <g className="spinner" style={{ transform: `rotate(${rot}deg)` }}>
              {cl.map((x, i) => {
                const a0 = i * step, a1 = a0 + step, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x2, y2] = pt(a1, IR), [x3, y3] = pt(a0, IR);
                const mid = a0 + step / 2, [tx, ty] = pt(mid, (R + IR) / 2 + 10), deg = mid * 180 / Math.PI;
                return (<g key={x.slug} className={`seg ${sel === i ? "on" : ""}`} tabIndex={0} role="button" aria-label={`${x.craft}, ${x.place}`}
                  onClick={() => { if (!busy) { setSel(i); setMsg(""); } }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(i); } }}>
                  <path d={`M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${IR} ${IR} 0 0 0 ${x3} ${y3}Z`} fill={shade(i, n)} stroke="#ffffff33" />
                  <text x={tx} y={ty} fill="#fff" fontSize="12.5" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${deg > 180 ? deg + 90 : deg - 90} ${tx} ${ty})`}>{x.craft.replace(/ (toys|metal craft|painting|embroidery|fabric|silk|brocade)$/i, "")}</text>
                </g>);
              })}
            </g>
            <circle cx={C} cy={C} r={IR - 6} fill="#0B1F3A" />
            <text x={C} y={C - 6} fill="#fff" fontSize="34" fontWeight="800" textAnchor="middle">Q</text>
            <text x={C} y={C + 20} fill="#9DB8FF" fontSize="11" fontWeight="700" textAnchor="middle" letterSpacing="1">ARTISAN</text>
            <path d={`M${C - 14} 4 L${C + 14} 4 L${C} 32Z`} fill="#C9A24A" stroke="#0B1F3A" strokeWidth="2" />
          </svg>
        </div>
        <div>
          {isMember(me) ? <button onClick={spin} disabled={busy || !cl.length}>{busy ? "Spinning…" : "Spin for today's cluster"}</button>
            : <div className="lock">{me ? "Spins that earn points open once your membership is verified." : <><Link href="/join">Join</Link> to spin and earn points. You can still explore every cluster.</>}</div>}
          {msg && <div className="ok">{msg}</div>}{err && <div className="err">{err}</div>}
          {c ? <div className="panel" style={{ marginTop: 16 }}>
            <span className="chip g">GI craft cluster</span><h2 style={{ fontSize: 28, margin: "8px 0 4px" }}>{c.craft}</h2>
            <div className="meta">{c.place} · {c.material}</div>
            <p>Gift idea: {c.gift}.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              <Link className="btn" href="/cart">Gift or buy in Q Cart</Link>
              <Link className="btn ghost" href="/innovate/new">List a maker's enterprise</Link>
              <a className="btn ghost" href={`https://www.google.com/maps/search/${encodeURIComponent(c.craft + " artisans " + c.place)}`} target="_blank" rel="noopener">Map the cluster</a>
            </div>
          </div> : <div className="empty" style={{ marginTop: 16 }}>Tap a segment or spin the wheel.</div>}
        </div>
      </div>
    </section>
  );
}
