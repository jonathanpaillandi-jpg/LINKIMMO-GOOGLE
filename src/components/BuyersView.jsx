import { useMemo, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Confirm, ContactActs, Icon, NewButton, Sheet, SheetHead } from "./ui";
import { matchingProperties } from "../lib/match";
import BuyerFields, { buyerError, buyerName, cleanBuyer, EMPTY_BUYER, RgpdNotice } from "./BuyerFields";
import { SearchList } from "./SearchesView";
import { dateTimeFr, timeAgo } from "../lib/format";

export const ACTIONS = { contacte: "Contacté", propose: "Proposé", ecarte: "Écarté" };

// Menu Acquéreurs : la base privée du membre
export function BuyersView() {
  const { buyers = [], searches, properties, excludedFor, userId, openBuyer, openNewBuyer, buyersReady } = useApp();
  const [q, setQ] = useState("");
  const mine = useMemo(() => searches.filter((s) => s.created_by === userId), [searches, userId]);
  const list = buyers.filter((b) => !q || buyerName(b).toLowerCase().includes(q.toLowerCase()) || (b.phone || "").includes(q));
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Acquéreurs</h1>
          <p>Vos clients et leurs recherches. Cette liste est visible par vous seul.</p>
        </div>
        <NewButton what="un acquéreur" onClick={openNewBuyer} />
      </div>
      <div className="toolbar">
        <div className="search-wrap"><input className="input search" placeholder="Nom ou téléphone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un acquéreur" /></div>
        <span className="tb-count">{list.length} acquéreur{list.length > 1 ? "s" : ""}</span>
      </div>
      {!buyersReady ? <div className="empty">La base acquéreurs sera disponible après la mise à jour de la base (migration v8).</div>
        : list.length === 0 ? <div className="empty">Aucun acquéreur pour l'instant. Ajoutez-en un, puis créez sa ou ses recherches.</div> : (
        <div className="b-list">
          {list.map((b) => {
            const ss = mine.filter((s) => s.buyer_id === b.id);
            const act = ss.filter((s) => s.status === "active");
            const n = new Set(act.flatMap((s) => matchingProperties(s, properties, excludedFor?.(s.id)).map((p) => p.id))).size;
            return (
              <article key={b.id} className="b-card">
                <button className="b-main" onClick={() => openBuyer(b.id)}>
                  <span className="b-top"><strong>{buyerName(b)}</strong>{act.some((s) => s.urgent) && <span className="late">Urgent</span>}</span>
                  <span className="b-what">{act.length ? act.map((s) => s.client_label).join(" ; ") : ss.length ? "Recherche en pause ou terminée" : "Aucune recherche"}</span>
                  <span className="b-why">{act.length > 0 && <b className={n ? "good" : ""}>{n ? `${n} bien${n > 1 ? "s" : ""} compatible${n > 1 ? "s" : ""}` : "Aucun bien compatible"}</b>}<span>{b.phone || "Numéro à compléter"}</span></span>
                </button>
                {b.phone && <a className="btn btn-sm btn-x" href={`tel:${b.phone.replace(/\s/g, "")}`} aria-label={`Appeler ${buyerName(b)}`} title="Appeler">{Icon.phone(16)}</a>}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BuyerNew({ onClose }) {
  const { reloadBuyers, openBuyer } = useApp();
  const [b, setB] = useState({ ...EMPTY_BUYER });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const bad = buyerError(b); if (bad) return setError(bad);
    setBusy(true);
    const { data, error } = await supabase.from("buyers").insert(cleanBuyer(b)).select("id").single();
    setBusy(false);
    if (error) return setError(error.message);
    await reloadBuyers();
    onClose();
    openBuyer(data.id);
  };
  return (
    <Sheet title="Nouvel acquéreur" onClose={onClose} size="medium" locked
      footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary" onClick={save} disabled={busy}>Enregistrer</button></>}>
      <section className="section">
        <BuyerFields value={b} onChange={setB} />
        {error && <p className="error">{error}</p>}
      </section>
    </Sheet>
  );
}

export function BuyerDetail({ buyer, onClose }) {
  const { searches, userId, editSearch, reloadBuyers, actions = [], openProperty, openSearch, reload } = useApp();
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const ss = searches.filter((s) => s.created_by === userId && s.buyer_id === buyer.id);
  const hist = actions.filter((a) => ss.some((s) => s.id === a.search_id));

  const startEdit = () => setEdit({ last_name: buyer.last_name, first_name: buyer.first_name || "", phone: buyer.phone || "", phone2: buyer.phone2 || "", had2: !!buyer.phone2 });
  const save = async () => {
    const bad = buyerError(edit); if (bad) return setError(bad);
    const { error } = await supabase.from("buyers").update(cleanBuyer(edit)).eq("id", buyer.id);
    if (error) return setError(error.message);
    setEdit(null); setError(null);
    reloadBuyers();
  };
  const remove = async () => {
    const { error } = await supabase.from("buyers").delete().eq("id", buyer.id);
    if (error) return alert("Suppression impossible : " + error.message);
    await reloadBuyers(); reload();
    onClose();
  };

  return (
    <Sheet title={buyerName(buyer)} compact onClose={onClose} size="drawer" footerClass="fiche-bar"
      footer={edit ? <><button className="btn btn-primary" onClick={save}>Enregistrer</button><button className="btn" onClick={() => { setEdit(null); setError(null); }}>Annuler</button></>
        : <button className="btn btn-primary" onClick={startEdit}>{Icon.edit(17)} Modifier</button>}
      head={<SheetHead title={buyerName(buyer)} meta={<>{buyer.ref && <span>{buyer.ref}</span>}<span>{Icon.lock(12)} Visible par vous seul</span></>} sub={buyer.phone || "Numéro à compléter"} />}>
      {edit ? (
        <section className="section"><BuyerFields value={edit} onChange={setEdit} />{error && <p className="error">{error}</p>}</section>
      ) : buyer.phone ? <div className="acts"><ContactActs name={buyerName(buyer)} phone={buyer.phone} /></div>
        : <p className="error" style={{ marginTop: 14 }}>Numéro manquant : ajoutez-le pour pouvoir vérifier cet acquéreur auprès des confrères.</p>}

      <section className="section">
        <div className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Recherches <span className="match-pill">{ss.length}</span></span>
          <NewButton what="une recherche" onClick={() => editSearch(null, { buyer_id: buyer.id })} />
        </div>
        {ss.length === 0 ? <p className="muted small">Aucune recherche pour cet acquéreur.</p> : (
          <SearchList items={ss} hideOwner />
        )}
      </section>

      <section className="section">
        <div className="section-title">Biens traités <span className="match-pill">{new Set(hist.map((a) => a.property_id || a.property_label)).size}</span></div>
        {hist.length === 0 ? <p className="muted small">Les biens contactés, proposés ou écartés depuis ses recherches apparaîtront ici.</p> : hist.map((a) => (
          <div key={a.id} className="n-row">
            <button onClick={() => (a.property_id ? openProperty(a.property_id) : openSearch(a.search_id))}>
              <span className="meta"><span className={"a-" + a.action}>{ACTIONS[a.action]}</span><span>{timeAgo(a.created_at)}</span></span>
              <strong>{a.property_label || "Bien supprimé"}</strong>
              {a.reason && <span className="n-txt">{a.reason}</span>}
            </button>
          </div>
        ))}
      </section>

      <section className="section">
        <RgpdNotice />
        <p className="b-why" style={{ marginTop: 8 }}>Ajouté le {dateTimeFr(buyer.created_at)}</p>
      </section>
      <button className="btn btn-del" onClick={() => setConfirm(true)}>{Icon.trash(16)} Supprimer cet acquéreur</button>

      {confirm && <Confirm title="Supprimer cet acquéreur ?" danger confirmLabel="Supprimer"
        text="Son nom et son téléphone seront effacés. Ses recherches restent en place, sans nom." onCancel={() => setConfirm(false)} onConfirm={remove} />}
    </Sheet>
  );
}
