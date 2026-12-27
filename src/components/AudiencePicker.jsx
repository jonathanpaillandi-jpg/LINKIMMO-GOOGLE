import { useMemo } from "react";
import { useApp } from "../context";
import { Avatar } from "./ui";

export const EMPTY_AUDIENCE = { share_networks: true, share_connections: false, users: [], groups: [] };

// Charge la diffusion enregistrée d'un bien ou d'une recherche (détenteur uniquement)
export async function loadAudience(supabase, table, key, item) {
  const { data } = await supabase.from(table).select("user_id, group_id").eq(key, item.id);
  return {
    share_networks: item.share_networks ?? true,
    share_connections: !!item.share_connections,
    users: (data || []).filter((r) => r.user_id).map((r) => r.user_id),
    groups: (data || []).filter((r) => r.group_id).map((r) => r.group_id),
  };
}

// Enregistre la liste de diffusion (on remplace l'ancienne)
export async function saveAudience(supabase, table, key, id, a) {
  const del = await supabase.from(table).delete().eq(key, id);
  if (del.error) throw del.error;
  const rows = [
    ...a.users.map((u) => ({ [key]: id, user_id: u })),
    ...a.groups.map((g) => ({ [key]: id, group_id: g })),
  ];
  if (rows.length) {
    const ins = await supabase.from(table).insert(rows);
    if (ins.error) throw ins.error;
  }
}

// Personnes qui verront l'élément, d'après les choix
export function useAudienceSize(a) {
  const { networkMemberIds, connectionIds, groups } = useApp();
  return useMemo(() => {
    const s = new Set();
    if (a.share_networks) networkMemberIds.forEach((id) => s.add(id));
    if (a.share_connections) connectionIds.forEach((id) => s.add(id));
    a.users.forEach((id) => s.add(id));
    groups.filter((g) => a.groups.includes(g.id)).forEach((g) => g.member_ids.forEach((id) => s.add(id)));
    return s.size;
  }, [a, networkMemberIds, connectionIds, groups]);
}

export default function AudiencePicker({ value: a, onChange, what = "ce bien" }) {
  const { network, networkMemberIds, connections, people, groups, features, go } = useApp();
  const size = useAudienceSize(a);
  const set = (k, v) => onChange({ ...a, [k]: v });
  const toggle = (k, id) => set(k, a[k].includes(id) ? a[k].filter((x) => x !== id) : [...a[k], id]);
  const pickable = people.filter((c) => !(a.share_networks && networkMemberIds.has(c.id)) && !(a.share_connections && connections.some((x) => x.id === c.id)));

  return (
    <div className="audience">
      {network && (
        <>
          <label className="check">
            <input type="checkbox" checked={a.share_networks} onChange={(e) => set("share_networks", e.target.checked)} />
            Réseau {network.name} : tous les membres ({networkMemberIds.size})
          </label>
          <p className="muted small" style={{ margin: "4px 0 12px 30px" }}>Chaque membre {network.name}, y compris les nouveaux, voit ce bien.</p>
        </>
      )}

      {features.personal && (
        <label className="check">
          <input type="checkbox" checked={a.share_connections} onChange={(e) => set("share_connections", e.target.checked)} disabled={!connections.length} />
          Tous mes confrères ({connections.length})
        </label>
      )}

      {features.groups && (
        <>
          <div className="field" style={{ marginTop: 12 }}><span>Groupes de partage</span>
            {groups.length ? (
              <div className="seg">
                {groups.map((g) => (
                  <button key={g.id} type="button" className={"seg-btn" + (a.groups.includes(g.id) ? " active" : "")} onClick={() => toggle("groups", g.id)} aria-pressed={a.groups.includes(g.id)}>
                    {g.name} ({g.member_ids.length})
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted small">Créez vos groupes dans l'onglet <button type="button" className="linklike" onClick={() => go("/reseau")}>Réseau</button>.</p>
            )}
          </div>
          {pickable.length > 0 && (
            <div className="field" style={{ marginTop: 12 }}><span>Membres ou confrères choisis un par un</span>
              <div className="seg">
                {pickable.map((c) => (
                  <button key={c.id} type="button" className={"seg-btn person" + (a.users.includes(c.id) ? " active" : "")} onClick={() => toggle("users", c.id)} aria-pressed={a.users.includes(c.id)}>
                    <Avatar profile={c} size={22} /> {c.display_name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <p className={"audience-total" + (size === 0 ? " warn" : "")}>
        {size === 0 ? `Personne d'autre que vous ne verra ${what}.` : `${size} personne${size > 1 ? "s" : ""} ver${size > 1 ? "ront" : "ra"} ${what}.`}
      </p>
    </div>
  );
}
