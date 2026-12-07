"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, list } from "@/lib/api";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";

const EMPTY = { type: "idea", title: "", description: "", industry: "", stage: "concept", tags: "", problem: "", objectives: "", collaboration: "", timeline: "", website: "", founders: "", visibility: "members", needs: "" };

function Editor() {
  const sp = useSearchParams();
  const id = sp.get("id");
  const router = useRouter();
  const [f, setF] = useState<any>(() => ({ ...EMPTY, type: ["idea", "project", "startup", "enterprise"].includes(sp.get("type") || "") ? sp.get("type") : "idea" }));
  const [prog, setProg] = useState<any>(null);
  const [sug, setSug] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id) api(`/opportunities/${id}`).then(o => setF({ ...o, tags: o.tags.join(", "), needs: o.needs.map((n: any) => n.label).join(", ") })).catch(e => setErr(e.message));
  }, [id]);
  useEffect(() => {
    // Learning-to-project loop: arriving from an AI Campus programme pre-fills a draft the member reviews before saving.
    const slug = sp.get("program");
    if (!slug || id) return;
    api(`/programs/${slug}`).then(p => {
      setProg(p);
      setF((x: any) => ({ ...x, type: "project", program_id: p.id, tags: [p.pillar === "agents" ? "AI agent" : "AI", "AI Campus"].join(", "),
        objectives: x.objectives || `Built during ${p.title} on QlickStarter AI Campus.` }));
    }).catch(() => {});
  }, [sp, id]);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async (submit: boolean) => {
    setErr(""); setBusy(true);
    const body = { ...f, tags: list(f.tags), needs: list(f.needs) };
    if (!body.program_id) delete body.program_id;
    for (const k of ["id", "owner", "status", "published_at", "updated_at", "moderation_reason"]) delete body[k];
    try {
      const o = id ? await api(`/opportunities/${id}`, { method: "PATCH", body }) : await api("/opportunities", { method: "POST", body });
      if (submit && ["draft", "changes_requested"].includes(o.status)) await api(`/opportunities/${o.id}/submit`, { method: "POST" });
      router.push("/me");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const suggest = async () => {
    try { setSug(await api("/assist/suggest-tags", { method: "POST", body: { text: `${f.title}. ${f.description} ${f.problem}` } })); } catch (e: any) { setErr(e.message); }
  };
  return (
    <form className="panel" onSubmit={e => { e.preventDefault(); save(true); }}>
      {prog && <div className="why" style={{ marginBottom: 12 }}>Showcasing what you built in <b>{prog.title}</b>. Review everything and choose who can see it before you submit; nothing is published until a moderator approves it.</div>}
      <label htmlFor="type">Type</label>
      <select id="type" value={f.type} onChange={set("type")}><option value="idea">Idea</option><option value="project">Project</option><option value="startup">Startup</option><option value="enterprise">Enterprise initiative</option></select>
      <label htmlFor="title">Title</label><input id="title" required minLength={3} maxLength={140} value={f.title} onChange={set("title")} />
      <label htmlFor="desc">Description</label><textarea id="desc" required minLength={10} maxLength={4000} value={f.description} onChange={set("description")} />
      <button type="button" className="small ghost" style={{ marginTop: 8 }} onClick={suggest}>Suggest tags and summary</button>
      {sug && <div className="why" style={{ marginTop: 8 }}><b>{sug.label}</b><br />Tags: {sug.tags.join(", ") || "none found"}<br />Summary: {sug.summary}<br />
        {sug.tags.length > 0 && <button type="button" className="small" style={{ marginTop: 6 }} onClick={() => setF({ ...f, tags: [...new Set([...list(f.tags), ...sug.tags])].join(", ") })}>Add these tags</button>}</div>}
      <label htmlFor="problem">Problem</label><textarea id="problem" maxLength={3000} value={f.problem} onChange={set("problem")} style={{ minHeight: 70 }} />
      <label htmlFor="obj">Objectives</label><input id="obj" maxLength={3000} value={f.objectives} onChange={set("objectives")} />
      <label htmlFor="needs">Resource needs (comma separated)</label><input id="needs" required value={f.needs} onChange={set("needs")} placeholder="Technology co-founder, Mentor in logistics" />
      <label htmlFor="tags">Tags (comma separated)</label><input id="tags" value={f.tags} onChange={set("tags")} />
      <div className="cols" style={{ gap: 12 }}>
        <div><label htmlFor="ind">Industry</label><input id="ind" maxLength={80} value={f.industry} onChange={set("industry")} /></div>
        <div><label htmlFor="stage">Stage</label><select id="stage" value={f.stage} onChange={set("stage")}>{["concept", "planning", "pre-seed", "seed", "growth", "active"].map(x => <option key={x}>{x}</option>)}</select></div>
        <div><label htmlFor="col">Collaboration type</label><input id="col" maxLength={120} value={f.collaboration} onChange={set("collaboration")} /></div>
        <div><label htmlFor="tl">Timeline</label><input id="tl" maxLength={120} value={f.timeline} onChange={set("timeline")} /></div>
        <div><label htmlFor="web">Website</label><input id="web" type="url" pattern="https://.*" maxLength={200} value={f.website} onChange={set("website")} placeholder="https://" /></div>
        <div><label htmlFor="fd">Founders (startups)</label><input id="fd" maxLength={200} value={f.founders} onChange={set("founders")} /></div>
      </div>
      <label htmlFor="vis">Who can see it once published</label>
      <select id="vis" value={f.visibility} onChange={set("visibility")}><option value="members">Verified members</option><option value="public">Everyone, including visitors</option></select>
      <p className="mini">Editing the title, description or other key details of a published record sends it back for review.</p>
      <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
        <button type="button" className="ghost" disabled={busy} onClick={() => save(false)}>Save draft</button>
        <button disabled={busy}>Submit for review</button>
      </div>
      {err && <div className="err">{err}</div>}
    </form>
  );
}
export default function Page() {
  return (<>
    <PageHero eyebrow="Innovate" title="Submit an idea, project or venture" lede="Tell the network what you're building and what help you need. Save a draft or send it for review; a moderator publishes it or asks for changes." crumbs={[["/innovate", "Innovate"]]} />
    <section className="wrap section tight" style={{ maxWidth: 860 }}>
      <Gate what="submit ideas or ventures"><Suspense><Editor /></Suspense></Gate>
    </section>
  </>);
}
