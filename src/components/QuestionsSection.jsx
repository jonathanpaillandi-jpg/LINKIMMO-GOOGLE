import { timeAgo } from "../lib/format";
import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";

// Questions / réponses sur un bien. Les réponses du détenteur forment la FAQ du bien,
// qui se construit d'elle-même au fil des échanges (sans IA).
// kind "search" : mêmes questions-réponses sur une recherche (table search_questions)
export default function QuestionsSection({ p, kind = "property", signal = 0, defaultOpen = false }) {
  const T = kind === "search"
    ? { table: "search_questions", fk: "search_id", rpc: "answer_search_question", owner: "au créateur de la recherche" }
    : { table: "property_questions", fk: "property_id", rpc: "answer_question", owner: "au détenteur" };
  const { userId, isAdmin, reload } = useApp();
  const isOwner = p.created_by === userId;
  const [items, setItems] = useState([]);
  const [mine, setMine] = useState(new Set());   // mes propres questions : moi seul sais que ce sont les miennes
  const [missing, setMissing] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (!signal) return;
    setOpen(true);
    const x = setTimeout(() => document.getElementById("questions")?.scrollIntoView({ behavior: "smooth", block: "start" }), 200);
    return () => clearTimeout(x);
  }, [signal]);

  const load = async () => {
    const { data, error } = await supabase.from(T.table).select(`id, ${T.fk}, question, answer, answered_at, created_at`).eq(T.fk, p.id).order("created_at");
    if (error) { setMissing(true); return; }
    setItems(data || []);
    supabase.rpc("my_question_ids").then(({ data: ids }) => setMine(new Set((ids || []).map((x) => (typeof x === "string" ? x : Object.values(x)[0])))), () => {});
  };
  useEffect(() => { load(); }, [p.id]); // eslint-disable-line

  if (missing) return null; // mise à jour SQL v2 pas encore installée

  const pending = items.filter((q) => !q.answer);

  const ask = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy(true); setError(null);
    const row = { [T.fk]: p.id, question: question.trim() };
    if (isOwner && answer.trim()) row.answer = answer.trim();
    const { error } = await supabase.from(T.table).insert(row);
    setBusy(false);
    if (error) return setError(error.message);
    setQuestion(""); setAnswer(""); setAdding(false);
    load(); if (kind === "property") reload?.(); // met à jour le compteur des cartes
  };

  const reply = async (id) => {
    const text = (drafts[id] || "").trim();
    if (!text) return;
    setBusy(true); setError(null);
    const { error } = await supabase.rpc(T.rpc, { p_id: id, p_answer: text });
    setBusy(false);
    if (error) return setError(error.message);
    setDrafts((d) => ({ ...d, [id]: "" }));
    load(); if (kind === "property") reload?.(); // met à jour le compteur des cartes
  };

  const remove = async (id) => {
    const { error } = await supabase.from(T.table).delete().eq("id", id);
    if (error) return setError(error.message);
    load(); if (kind === "property") reload?.(); // met à jour le compteur des cartes
  };

  const canDelete = (q) => isOwner || isAdmin || (mine.has(q.id) && !q.answer);

  return (
    <section className={"section fold comments" + (open ? " open" : "")} id="questions">
      <div className="fold-head">
        <button type="button" className="fold-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="fold-chev" aria-hidden="true">›</span>
          <span className="section-title" style={{ margin: 0 }}>Questions et réponses{items.length > 0 && <span className="match-pill">{items.length}</span>}{isOwner && pending.length > 0 && <span className="muted">{pending.length} sans réponse</span>}</span>
        </button>
      </div>
      {open && <div className="fold-body">

      {items.length === 0 && (
        <p className="muted small">
          {isOwner
            ? "Les questions des membres apparaîtront ici, sans leur nom. Vous le retrouvez dans votre accueil et vos notifications. Vos réponses sont visibles par tous ceux qui voient ce bien."
            : `La réponse sera visible par tous ceux qui voient ${kind === "search" ? "cette recherche" : "ce bien"}, pour éviter de reposer la même question.`}
        </p>
      )}

      {items.length > 0 && <div className="qa">{items.map((q) => (
        <div key={q.id} className="qa-row">
          <p className="meta"><span>{mine.has(q.id) ? "Votre question" : "Question d'un membre"}</span><span>{timeAgo(q.created_at)}</span>{canDelete(q) && <button onClick={() => remove(q.id)}>Supprimer</button>}</p>
          <strong>{q.question}</strong>
          {q.answer ? <p className="qa-a">{q.answer}</p>
            : isOwner ? (
              <div className="cm-form">
                <input className="input" value={drafts[q.id] || ""} onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))} placeholder="Votre réponse" aria-label="Réponse" />
                <button className="btn btn-primary btn-sm" disabled={busy || !(drafts[q.id] || "").trim()} onClick={() => reply(q.id)}>Répondre</button>
              </div>
            ) : <p className="qa-wait">En attente de réponse</p>}
        </div>
      ))}</div>}

      {isOwner && !adding ? <button className="linklike" style={{ marginTop: 14, textAlign: "left" }} onClick={() => setAdding(true)}>Ajouter une question fréquente et sa réponse</button> : (
        <form onSubmit={ask} className="cm-new">
          <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} aria-label={isOwner ? "Question fréquente" : `Poser une question ${T.owner}`} placeholder={isOwner ? "Question, ex. Montant de la taxe foncière ?" : `Poser une question ${T.owner}`} />
          {isOwner && <input className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Réponse" placeholder="Votre réponse" />}
          <button className="btn btn-primary btn-sm" disabled={busy || !question.trim()}>{isOwner ? "Ajouter" : "Envoyer"}</button>
        </form>
      )}
      {!isOwner && <p className="muted small" style={{ marginTop: 8 }}>Les membres voient la question sans votre nom. Seul {kind === "search" ? "le créateur de la recherche" : "le détenteur"} sait qui la pose.</p>}
      {error && <p className="error">{error}</p>}
      </div>}
    </section>
  );
}
