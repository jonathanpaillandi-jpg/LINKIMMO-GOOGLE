import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { AppCtx } from "./context";
import AuthScreen from "./components/AuthScreen";
import PropertiesView from "./components/PropertiesView";
import PropertyDetail from "./components/PropertyDetail";
import PropertyForm from "./components/PropertyForm";
import SearchesView from "./components/SearchesView";
import SearchDetail from "./components/SearchDetail";
import SearchForm from "./components/SearchForm";
import JournalView from "./components/JournalView";
import { isProductEvent } from "./lib/journal";
import HomeView from "./components/HomeView";
import FollowsView from "./components/FollowsView";
import { missingUpdates } from "./lib/dbcheck";
import { searchTitle } from "./lib/searchTitle";
import MeetingView from "./components/MeetingView";
import { MemberSheet } from "./components/MembersView";
import NetworkView from "./components/NetworkView";
import SharedProperty from "./components/SharedProperty";
import InviteSheet from "./components/InviteSheet";
import { InvitationAccept } from "./components/Invitation";
import NotificationsView, { useNotifications } from "./components/NotificationsView";
import { AppCtx as Ctx } from "./context";
import MyProfile from "./components/MyProfile";
import AdminPanel from "./components/AdminPanel";
import PartnersView, { PartnerForm, PartnerSheet } from "./components/PartnersView";
import { Avatar, Icon } from "./components/ui";
import { BuyerDetail, BuyerNew, BuyersView } from "./components/BuyersView";
import { buildSectors, loadContours } from "./lib/contours";
import { registerZones } from "./lib/match";

const BASE_VIEWS = ["accueil", "biens", "recherches", "acquereurs", "partenaires", "journal", "reunion", "reseau", "notifications", "suivis"];

function parseHash() {
  const [a, b] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { a: a === "membres" ? "reseau" : a || "accueil", b: b || null };
}
const EMPTY_NET = { network: null, memberIds: new Set(), connectionIds: new Set(), groups: [], roles: {} };

export default function App() {
  const [session, setSession] = useState(undefined);
  const [route, setRoute] = useState(parseHash());
  const [baseView, setBaseView] = useState(BASE_VIEWS.includes(parseHash().a) ? parseHash().a : "accueil");
  const [newOpen, setNewOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [panel, setPanel] = useState(null); // { kind: 'propertyForm'|'searchForm'|'profile'|'admin', item }
  const [menuOpen, setMenuOpen] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [partnersData, setPartnersData] = useState({ partners: undefined, recos: [] });
  const [access, setAccess] = useState(undefined);
  const [net, setNet] = useState(EMPTY_NET);
  const [buyersData, setBuyersData] = useState({ buyers: [], actions: [], suggestions: [], offers: [], views: {}, ready: false });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const onHash = () => {
      const r = parseHash();
      setRoute(r);
      if (BASE_VIEWS.includes(r.a)) setBaseView(r.a);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((path) => { window.location.hash = path; }, []);
  const closeOverlay = useCallback(() => go("/" + baseView), [go, baseView]);

  const load = useCallback(async () => {
    try {
      const [pf, pr, lk, fl, se, ev, tr, st, qu, qa] = await Promise.all([
        supabase.from("profiles").select("*").order("display_name"),
        supabase.from("properties").select("*").order("created_at", { ascending: false }),
        supabase.from("likes").select("property_id, user_id"),
        supabase.from("follows").select("property_id"),
        supabase.from("searches").select("*").order("created_at", { ascending: false }),
        supabase.from("events").select("*").order("created_at", { ascending: false }).limit(300),
        supabase.rpc("shared_tracking"),
        supabase.from("app_settings").select("*"),
        supabase.from("property_questions").select("id, property_id, question, answer, created_at").order("created_at", { ascending: false }),
        supabase.rpc("my_received_questions"),   // auteurs, seulement pour mes biens et mes recherches
      ]);
      const authors = Object.fromEntries((qa.error ? [] : qa.data || []).map((x) => [x.id, x.author_id]));
      const err = [pf, pr, lk, fl, se, ev, tr, st].find((r) => r.error)?.error;
      if (err) throw err;
      setData({
        profiles: pf.data,
        properties: pr.data,
        likes: lk.data,
        follows: new Set(fl.data.map((f) => f.property_id)),
        searches: se.data,
        events: ev.data,
        tracking: Object.fromEntries((tr.data || []).map((t) => [t.property_id, t])),
        settings: Object.fromEntries((st.data || []).map((s) => [s.key, s.value])),
        questions: qu.error ? [] : (qu.data || []).map((q) => ({ ...q, author_id: authors[q.id] })),
      });
      setLoadError(null);
    } catch (e) {
      setLoadError("Chargement impossible : " + e.message);
    }
  }, []);

  // Accès (réseau, essai, abonnement) et réseau personnel : réseau, confrères, groupes
  const loadAccess = useCallback(async () => {
    const { data, error } = await supabase.rpc("my_access");
    if (error) return setAccess({ access: false, reason: "erreur", message: error.message });
    setAccess((Array.isArray(data) ? data[0] : data) || { access: false, reason: "en_attente" });
  }, []);

  const loadNetwork = useCallback(async () => {
    const uid = (await supabase.auth.getSession()).data.session?.user?.id;
    const [nw, nm, cn, gr, gm] = await Promise.all([
      supabase.from("networks").select("*").order("created_at"),
      supabase.from("network_members").select("network_id, user_id, role"),
      supabase.from("connections").select("*"),
      supabase.from("contact_groups").select("id, name").order("name"),
      supabase.from("contact_group_members").select("group_id, user_id"),
    ]);
    const network = (nw.data || []).find((n) => (nm.data || []).some((m) => m.network_id === n.id && m.user_id === uid)) || null;
    setNet({
      network,
      memberIds: new Set((nm.data || []).filter((m) => network && m.network_id === network.id && m.user_id !== uid).map((m) => m.user_id)),
      roles: Object.fromEntries((nm.data || []).filter((m) => network && m.network_id === network.id).map((m) => [m.user_id, m.role])),
      connectionIds: new Set((cn.data || []).map((c) => (c.user_a === uid ? c.user_b : c.user_a))),
      groups: (gr.data || []).map((g) => ({ ...g, member_ids: (gm.data || []).filter((m) => m.group_id === g.id).map((m) => m.user_id) })),
    });
  }, []);

  // Base acquéreurs et biens traités (privés) : chargés à part, l'application fonctionne sans la mise à jour v8
  const loadBuyers = useCallback(async () => {
    const [bu, ac, sg, vw, sd, se, sf, of] = await Promise.all([
      supabase.from("buyers").select("*").order("last_name"),
      supabase.from("search_property_actions").select("*").order("created_at", { ascending: false }),
      supabase.from("property_suggestions").select("*").order("created_at", { ascending: false }),
      supabase.rpc("my_property_views"),
      supabase.rpc("my_property_sends"),
      supabase.rpc("my_seen_properties"),
      supabase.from("search_follows").select("search_id"),
      supabase.from("buyer_offers").select("id, property_id, search_id, offered_by, buyer_ref, message, status, created_at, answered_at").order("created_at", { ascending: false }),
    ]);
    setBuyersData({
      buyers: bu.error ? [] : bu.data || [], actions: ac.error ? [] : ac.data || [], ready: !bu.error,
      suggestions: sg.error ? [] : sg.data || [], offers: of.error ? [] : of.data || [],
      views: vw.error ? {} : Object.fromEntries((vw.data || []).map((v) => [v.property_id, v])),
      seen: se.error ? null : Object.fromEntries((se.data || []).map((v) => [v.property_id, v.last_at])),
      searchFollows: sf.error ? null : new Set((sf.data || []).map((f) => f.search_id)),
      sends: sd.error ? {} : Object.fromEntries((sd.data || []).map((v) => [v.property_id, v.sends])),
    });
  }, []);
  useEffect(() => { loadContours().then((c) => registerZones(buildSectors(c))).catch(() => {}); }, []);

  // Annuaire chargé à part : l'application fonctionne même si la mise à jour v3 n'est pas encore installée
  const loadPartners = useCallback(async () => {
    const [pa, re] = await Promise.all([
      supabase.from("partners").select("*").order("name"),
      supabase.from("partner_recommendations").select("*").order("created_at"),
    ]);
    if (pa.error || re.error) return setPartnersData({ partners: null, recos: [] });
    setPartnersData({ partners: pa.data, recos: re.data });
  }, []);

  useEffect(() => {
    if (session) loadAccess();
    else { setData(null); setAccess(undefined); setNet(EMPTY_NET); }
  }, [session, loadAccess]);

  useEffect(() => {
    if (session && access?.access) {
      // Après la date de présentation, la base décoche toutes les sélections (une fois), puis on recharge
      supabase.rpc("presentation_rollover").then(({ data }) => { if (data) load(); });
      load(); loadPartners(); loadNetwork(); loadBuyers();
    }
  }, [session, access, load, loadPartners, loadNetwork, loadBuyers]);

  // Rafraîchit le journal toutes les minutes
  useEffect(() => {
    if (!session) return;
    const t = setInterval(async () => {
      const { data: ev } = await supabase.from("events").select("*").order("created_at", { ascending: false }).limit(300);
      if (ev) setData((d) => (d ? { ...d, events: ev } : d));
    }, 60000);
    return () => clearInterval(t);
  }, [session]);

  const userId = session?.user?.id;
  const profilesById = useMemo(() => Object.fromEntries((data?.profiles || []).map((p) => [p.id, p])), [data]);
  const me = profilesById[userId];

  const properties = useMemo(() => {
    if (!data) return [];
    const counts = {};
    const mine = new Set();
    for (const l of data.likes) {
      counts[l.property_id] = (counts[l.property_id] || 0) + 1;
      if (l.user_id === userId) mine.add(l.property_id);
    }
    return data.properties.map((p) => ({
      ...p,
      owner: profilesById[p.created_by],
      likeCount: counts[p.id] || 0,
      liked: mine.has(p.id),
      followed: data.follows.has(p.id) || mine.has(p.id), // les anciens cœurs sont repris comme des biens suivis
      sharedTracking: data.tracking[p.id] || null,
    }));
  }, [data, profilesById, userId]);

  const searches = useMemo(
    // titre affiché toujours court et composé des critères (les recherches détaillées n'ont plus de titre libre)
    () => (data?.searches || []).map((s) => ({ ...s, client_label: s.zones?.length ? searchTitle(s) : s.client_label, owner: profilesById[s.created_by], followed: !!buyersData.searchFollows?.has(s.id) })),
    [data, profilesById, buyersData.searchFollows]
  );

  const unread = useMemo(() => {
    if (!data || !me) return 0;
    const seen = new Date(me.journal_seen_at).getTime();
    const mySearches = searches.filter((s) => s.created_by === userId);
    return data.events.filter(
      (e) => e.actor_id !== userId && new Date(e.created_at).getTime() > seen && isProductEvent(e) && !!mySearches  // nouveautés du marché depuis la dernière visite du journal
    ).length;
  }, [data, me, userId, properties, searches]);

  // Pour l'administrateur seul : la base a-t-elle toutes les mises à jour que l'application attend ?
  const [dbMissing, setDbMissing] = useState(undefined);
  const checkDb = useCallback(async () => { setDbMissing(undefined); setDbMissing(await missingUpdates()); }, []);
  useEffect(() => { if (me?.is_admin) checkDb(); }, [me?.is_admin, checkDb]);

  const toggleLike = async (p) => {
    const q = p.liked
      ? supabase.from("likes").delete().eq("property_id", p.id).eq("user_id", userId)
      : supabase.from("likes").insert({ property_id: p.id });
    const { error } = await q;
    if (error) return alert("Action impossible : " + error.message);
    setData((d) => ({
      ...d,
      likes: p.liked ? d.likes.filter((l) => !(l.property_id === p.id && l.user_id === userId)) : [...d.likes, { property_id: p.id, user_id: userId }],
    }));
  };

  const toggleFollow = async (p) => {
    const q = p.followed
      ? supabase.from("follows").delete().eq("property_id", p.id).eq("user_id", userId)
      : supabase.from("follows").insert({ property_id: p.id });
    const { error } = await q;
    if (error) return alert("Action impossible : " + error.message);
    if (p.followed && p.liked) await toggleLike(p); // ne plus suivre retire aussi l'ancien cœur
    setData((d) => {
      const f = new Set(d.follows);
      p.followed ? f.delete(p.id) : f.add(p.id);
      return { ...d, follows: f };
    });
  };

  const toggleFollowSearch = async (s) => {
    if (!buyersData.searchFollows) return alert("Le suivi des recherches attend la mise à jour v17 de la base.");
    const { error } = await (s.followed
      ? supabase.from("search_follows").delete().eq("search_id", s.id).eq("user_id", userId)
      : supabase.from("search_follows").insert({ search_id: s.id }));
    if (error) return alert("Action impossible : " + error.message);
    setBuyersData((d) => {
      const f = new Set(d.searchFollows);
      s.followed ? f.delete(s.id) : f.add(s.id);
      return { ...d, searchFollows: f };
    });
  };

  const markNotificationsSeen = useCallback(async () => {
    if (!userId) return;
    const now = new Date().toISOString();
    await supabase.from("profiles").update({ notifications_seen_at: now }).eq("id", userId);
    setData((d) => d && { ...d, profiles: d.profiles.map((p) => (p.id === userId ? { ...p, notifications_seen_at: now } : p)) });
  }, [userId]);

  const markJournalSeen = useCallback(async () => {
    if (!userId) return;
    const now = new Date().toISOString();
    await supabase.from("profiles").update({ journal_seen_at: now }).eq("id", userId);
    setData((d) => d && { ...d, profiles: d.profiles.map((p) => (p.id === userId ? { ...p, journal_seen_at: now } : p)) });
  }, [userId]);

  if (session === undefined) return <div className="loading">Chargement…</div>;
  // Lien vers un bien : s'ouvre avec ou sans compte
  if (route.a === "p" && route.b) return <SharedProperty key={route.b} token={route.b} onMember={(id) => go("/bien/" + id)} />;
  const inviteToken = route.a === "invitation" ? route.b : null;
  if (!session) return <AuthScreen key={inviteToken || "auth"} inviteToken={inviteToken} />;
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />;
  if (inviteToken) {
    return <InvitationAccept token={inviteToken} onSignOut={() => supabase.auth.signOut()}
      onDone={async () => { go("/biens"); await loadAccess(); }} />;
  }
  if (access === undefined) return <div className="loading">Chargement…</div>;
  if (access.reason === "profil") return <Onboarding userId={userId} onDone={loadAccess} />;
  if (!access.access) return <NoAccess access={access} onRetry={loadAccess} />;
  if (!data) {
    return (
      <div className="loading" style={{ flexDirection: "column", gap: 12 }}>
        {loadError ? <><p className="error">{loadError}</p><button className="btn" onClick={load}>Réessayer</button></> : "Chargement…"}
      </div>
    );
  }
  if (!me) {
    return (
      <div className="auth">
        <h1 className="auth-title">Link'Immo</h1>
        <p className="auth-sub">Profil introuvable. Contactez l'administrateur du réseau.</p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </div>
    );
  }

  const ctx = {
    userId, me, profilesById, profiles: data.profiles, properties, searches, events: data.events,
    settings: data.settings, isAdmin: !!me.is_admin, reload: load, go, toggleLike, toggleFollow, toggleFollowSearch,
    openProperty: (id) => go("/bien/" + id),
    openSearch: (id) => go("/recherche/" + id),
    openMember: (id) => go("/membre/" + id),
    editProperty: (p) => setPanel({ kind: "propertyForm", item: p || null }),
    editSearch: (s, preset) => setPanel({ kind: "searchForm", item: s || null, preset }),
    buyers: buyersData.buyers, buyersReady: buyersData.ready, buyersById: Object.fromEntries(buyersData.buyers.map((b) => [b.id, b])),
    actions: buyersData.actions, reloadBuyers: loadBuyers, reloadActions: loadBuyers,
    suggestions: buyersData.suggestions, offers: buyersData.offers || [], propertyViews: buyersData.views, propertySends: buyersData.sends || {}, seen: buyersData.seen || null,
    markSeen: (id) => setBuyersData((d) => (d.seen ? { ...d, seen: { ...d.seen, [id]: new Date().toISOString() } } : d)), reloadSocial: loadBuyers,
    openNewBuyer: () => setPanel({ kind: "buyerNew" }),
    excludedFor: (sid) => new Set(buyersData.actions.filter((a) => a.search_id === sid && a.action === "ecarte").map((a) => a.property_id)),
    openBuyer: (id) => go("/acquereur/" + id),
    partners: partnersData.partners, partnerRecos: partnersData.recos, reloadPartners: loadPartners,
    openPartner: (id) => go("/partenaire/" + id),
    editPartner: (p) => setPanel({ kind: "partnerForm", item: p || null }),
    markJournalSeen, markNotificationsSeen, questions: data.questions,
    access, network: net.network, networkMemberIds: net.memberIds, connectionIds: net.connectionIds, groups: net.groups,
    networkMembers: data.profiles.filter((p) => net.memberIds.has(p.id)),
    connections: data.profiles.filter((p) => net.connectionIds.has(p.id)),
    contacts: data.profiles.filter((p) => p.id === userId || net.memberIds.has(p.id) || net.connectionIds.has(p.id)),
    reloadNetwork: loadNetwork, dbMissing, checkDb,
    networkRoles: net.roles, isFounder: ["founder", "admin"].includes(net.roles[userId]),
    people: data.profiles.filter((p) => p.id !== userId && (net.memberIds.has(p.id) || net.connectionIds.has(p.id))),
    features: {
      personal: data.settings.feature_personal_invites === "on",
      groups: data.settings.feature_groups === "on",
      anonymized: data.settings.feature_anonymized_share === "on",
      meeting: data.settings.feature_meeting === "on",
    },
  };

  const inviteRights = { network: !!net.network && (ctx.isAdmin || ctx.isFounder), personal: !!ctx.features.personal };
  const tabs = [
    ["accueil", "Accueil", Icon.today(18)],
    ["biens", "Biens", Icon.home(18)],
    ["recherches", "Recherches", Icon.search(18)],
    ["acquereurs", "Acquéreurs", Icon.member(18)],
    ["partenaires", "Partenaires", Icon.users(18)],
    ["suivis", "Suivis", Icon.follow(false, 18)],
    ["journal", "Journal", Icon.activity(18)],
    ...(ctx.features.meeting ? [["reunion", "Réunion", Icon.screen(18)]] : []),
    ["reseau", "Réseau", Icon.net(18)],
  ];
  const tabButtons = tabs.map(([k, label, icon]) => (
    <button key={k} className={"tab" + (baseView === k ? " on" : "")} onClick={() => go("/" + k)}>
      {icon}<span>{label}</span>{k === "journal" && unread > 0 && <span className="badge">{unread}</span>}
    </button>
  ));

  const overlayProperty = route.a === "bien" && route.b ? properties.find((p) => p.id === route.b) : null;
  const overlaySearch = route.a === "recherche" && route.b ? searches.find((s) => s.id === route.b) : null;
  const overlayMember = route.a === "membre" && route.b ? profilesById[route.b] : null;

  return (
    <AppCtx.Provider value={ctx}>
      <header className="topbar">
        <button className="brand" onClick={() => go("/accueil")} aria-label="Accueil">Link'Immo <span>inter-cabinet</span></button>
        <nav className="tabs" aria-label="Navigation principale">{tabButtons}</nav>
        <div className="top-actions">
          <div className="new-wrap">
            <button className="btn btn-primary btn-sm" onClick={() => setNewOpen((v) => !v)} aria-expanded={newOpen} aria-haspopup="menu" aria-label="Nouveau">{Icon.plus(16)}<span className="hide-mobile new-txt">Nouveau</span></button>
            {newOpen && <NewMenu ctx={ctx} onClose={() => setNewOpen(false)} />}
          </div>
          {(inviteRights.network || inviteRights.personal) && (
            <button className="icon-top" onClick={() => setInviting(true)} aria-label="Inviter un confrère" title="Inviter un confrère">{Icon.userPlus(22)}</button>
          )}
          <BellButton active={baseView === "notifications"} />
          <button className="me-btn" onClick={() => setMenuOpen((v) => !v)} aria-label="Mon compte" aria-expanded={menuOpen}>
            {me.avatar_url ? <img src={me.avatar_url} alt="" /> : <Avatar profile={me} size={34} />}
          </button>
        </div>
        {menuOpen && (
          <div className="menu" onMouseLeave={() => setMenuOpen(false)}>
            <button onClick={() => { setPanel({ kind: "profile" }); setMenuOpen(false); }}>Mon profil</button>
            <button onClick={() => { ctx.openMember(me.id); setMenuOpen(false); }}>Ma fiche membre</button>
            {ctx.isAdmin && <button onClick={() => { setPanel({ kind: "admin" }); setMenuOpen(false); }}>Administration</button>}
            <button onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
          </div>
        )}
      </header>

      {ctx.isAdmin && dbMissing?.length > 0 && (
        <div className="trial-banner">La base attend une mise à jour. <button className="linklike" onClick={() => setPanel({ kind: "admin" })}>Voir ce qui manque</button></div>
      )}
      {access.reason === "essai" && (
        <div className="trial-banner">
          Essai gratuit jusqu'au {new Date(access.trial_ends_at).toLocaleDateString("fr-FR")}. Ensuite, abonnement mensuel ou annuel.
        </div>
      )}
      {loadError && <div className="page"><p className="error">{loadError} <button className="btn btn-sm" onClick={load}>Réessayer</button></p></div>}

      {(baseView === "accueil" || (baseView === "reunion" && !ctx.features.meeting)) && <HomeView />}
      {baseView === "biens" && <PropertiesView />}
      {baseView === "recherches" && <SearchesView />}
      {baseView === "acquereurs" && <BuyersView />}
      {baseView === "journal" && <JournalView />}
      {baseView === "reunion" && ctx.features.meeting && <MeetingView />}
      {baseView === "reseau" && <NetworkView />}
      {baseView === "notifications" && <NotificationsView />}
      {baseView === "partenaires" && <PartnersView />}
      {baseView === "suivis" && <FollowsView />}

      {/* Mobile : barre du bas (Accueil, Biens, +, Recherches, Plus) */}
      <nav className="bottom-nav" aria-label="Navigation">
        {[["biens", "Biens", Icon.home(20)], ["recherches", "Recherches", Icon.search(20)]].map(([k, l, ic]) => (
          <button key={k} className={"tab" + (baseView === k ? " on" : "")} onClick={() => go("/" + k)}>{ic}<span>{l}</span></button>
        ))}
        <button className="tab tab-plus" onClick={() => setNewOpen((v) => !v)} aria-label="Nouveau">{Icon.plus(26)}</button>
        <button className={"tab" + (baseView === "acquereurs" ? " on" : "")} onClick={() => go("/acquereurs")}>{Icon.member(20)}<span>Acquéreurs</span></button>
        <button className={"tab" + (["partenaires", "suivis", "journal", "reunion", "reseau"].includes(baseView) ? " on" : "")} onClick={() => setMoreOpen((v) => !v)}>
          <span className="more-dots" aria-hidden="true">•••</span><span>Plus</span>{unread > 0 && <span className="badge">{unread}</span>}
        </button>
      </nav>
      {moreOpen && (
        <div className="more-sheet" onClick={() => setMoreOpen(false)}>
          <div className="more-panel" onClick={(e) => e.stopPropagation()}>
            <p className="more-title">Autres espaces</p>
            {[["accueil", "Accueil", Icon.today(20)], ["partenaires", "Partenaires", Icon.users(20)], ["suivis", "Suivis", Icon.follow(false, 20)], ["journal", "Journal", Icon.activity(20)], ...(ctx.features.meeting ? [["reunion", "Réunion", Icon.screen(20)]] : []), ["reseau", "Réseau", Icon.net(20)]].map(([k, l, ic]) => (
              <button key={k} className={baseView === k ? "on" : ""} onClick={() => { go("/" + k); setMoreOpen(false); }}>{ic}<span>{l}</span>{k === "journal" && unread > 0 && <span className="badge">{unread}</span>}</button>
            ))}
          </div>
        </div>
      )}
      {newOpen && <div className="new-sheet-mobile"><NewMenu ctx={ctx} onClose={() => setNewOpen(false)} mobile /></div>}

      {route.a === "bien" && route.b && (overlayProperty
        ? <PropertyDetail key={overlayProperty.id} property={overlayProperty} onClose={closeOverlay} />
        : <NotFound onClose={closeOverlay} what="Ce bien n'existe plus ou n'est plus partagé." />)}
      {route.a === "recherche" && route.b && (overlaySearch
        ? <SearchDetail key={overlaySearch.id} search={overlaySearch} onClose={closeOverlay} />
        : <NotFound onClose={closeOverlay} what="Cette recherche n'existe plus." />)}
      {route.a === "acquereur" && route.b && (buyersData.buyers.find((x) => x.id === route.b)
        ? <BuyerDetail key={route.b} buyer={buyersData.buyers.find((x) => x.id === route.b)} onClose={closeOverlay} />
        : buyersData.ready && <NotFound onClose={() => go("/acquereurs")} what="Cet acquéreur n'existe plus." />)}
      {overlayMember && <MemberSheet member={overlayMember} onClose={closeOverlay} />}
      {route.a === "partenaire" && route.b && (partnersData.partners?.find((x) => x.id === route.b)
        ? <PartnerSheet partner={partnersData.partners.find((x) => x.id === route.b)} onClose={closeOverlay} />
        : partnersData.partners !== undefined && <NotFound onClose={closeOverlay} what="Ce partenaire n'existe plus." />)}

      {panel?.kind === "propertyForm" && (
        <PropertyForm editing={panel.item} onClose={() => setPanel(null)}
          onSaved={async (id) => { setPanel(null); await load(); if (id) go("/bien/" + id); }} />
      )}
      {panel?.kind === "searchForm" && (
        <SearchForm editing={panel.item} preset={panel.preset} onClose={() => setPanel(null)}
          onSaved={async (id) => { setPanel(null); await load(); if (id) go("/recherche/" + id); }} />
      )}
      {panel?.kind === "partnerForm" && (
        <PartnerForm editing={panel.item} onClose={() => setPanel(null)}
          onSaved={async (id) => { setPanel(null); await loadPartners(); load(); if (id) go("/partenaire/" + id); }} />
      )}
      {panel?.kind === "profile" && <MyProfile onClose={() => setPanel(null)} />}
      {panel?.kind === "buyerNew" && <BuyerNew onClose={() => setPanel(null)} />}
      {inviting && <InviteSheet onClose={() => setInviting(false)} onCreated={() => {}} />}
      {panel?.kind === "admin" && <AdminPanel onClose={() => setPanel(null)} />}
    </AppCtx.Provider>
  );
}

// Cloche des notifications personnelles (questions à traiter, favoris, partages…)
function BellButton({ active }) {
  const { count } = useNotifications();
  return (
    <a className={"bell-btn" + (active ? " on" : "")} href="#/notifications" aria-label={`Notifications${count ? ` (${count} nouvelles)` : ""}`}>
      {Icon.bell(20)}{count > 0 && <span className="badge">{count > 99 ? "99+" : count}</span>}
    </a>
  );
}

// Première connexion : la fiche doit être complétée avant d'accéder à l'outil
function Onboarding({ userId, onDone }) {
  const [me, setMe] = useState(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
    setMe(data);
  }, [userId]);
  useEffect(() => { load(); }, [load]);
  if (!me) return <div className="loading">Chargement…</div>;
  return (
    <Ctx.Provider value={{ me, reload: load }}>
      <div className="auth"><div className="auth-hero"><h1 className="auth-title">Link'Immo</h1><p>Collaboration · Confiance · Performance</p></div></div>
      <MyProfile onboarding onClose={() => supabase.auth.signOut()} onDone={onDone} />
    </Ctx.Provider>
  );
}

function NoAccess({ access, onRetry }) {
  const ended = access.reason === "essai_termine";
  return (
    <div className="auth">
      <div className="auth-hero">
        <h1 className="auth-title">Link'Immo</h1>
        <p>Collaboration · Confiance · Performance</p>
      </div>
      <div className="section">
        {ended ? (
          <>
            <p><strong>Votre période d'essai est terminée.</strong></p>
            <p className="muted" style={{ marginTop: 8 }}>
              Vos biens, vos recherches et vos confrères sont conservés. L'abonnement mensuel ou annuel arrive très bientôt : en attendant, contactez la personne qui vous a invité pour activer votre accès.
            </p>
          </>
        ) : access.reason === "erreur" ? (
          <p className="error">Vérification de l'accès impossible : {access.message}</p>
        ) : (
          <>
            <p><strong>Votre compte est créé.</strong></p>
            <p className="muted" style={{ marginTop: 8 }}>
              Link'Immo fonctionne sur invitation. Ouvrez le lien qu'un confrère ou l'administrateur du réseau vous a envoyé, ou attendez la validation de votre compte.
            </p>
          </>
        )}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn-primary" onClick={onRetry}>Vérifier à nouveau</button>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </div>
    </div>
  );
}

function NewPassword({ onDone }) {
  const [pwd, setPwd] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (pwd.length < 8) return setError("8 caractères minimum.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    setBusy(false);
    if (error) return setError(error.message);
    onDone();
  };
  return (
    <form className="auth" onSubmit={submit}>
      <h1 className="auth-title">Nouveau mot de passe</h1>
      <p className="auth-sub">Choisissez votre nouveau mot de passe.</p>
      <label className="field"><span>Mot de passe</span><input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} autoComplete="new-password" /></label>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "…" : "Enregistrer"}</button>
    </form>
  );
}

function NotFound({ onClose, what }) {
  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet narrow">
        <div className="sheet-body"><p>{what}</p></div>
        <div className="sheet-footer"><button className="btn" onClick={onClose}>Fermer</button></div>
      </div>
    </div>
  );
}

// Bouton « + » : tout ce qu'on peut créer, au même endroit
function NewMenu({ ctx, onClose, mobile }) {
  const items = [
    ["Un bien", "Collez le lien de l'annonce pour pré-remplir", Icon.home(18), () => ctx.editProperty(null)],
    ["Une recherche acquéreur", "Avec ses critères et ses secteurs", Icon.search(18), () => ctx.editSearch(null)],
    ["Un acquéreur", "Nom, prénom, téléphone", Icon.member(18), () => ctx.openNewBuyer()],
    ["Un partenaire", "Notaire, diagnostiqueur, artisan…", Icon.users(18), () => ctx.editPartner(null)],
  ];
  return (
    <>
      {!mobile && <div className="new-backdrop" onClick={onClose} />}
      <div className={"new-menu" + (mobile ? " mobile" : "")} role="menu">
        {mobile && <div className="new-menu-title">Ajouter</div>}
        {items.map(([t, d, ic, fn]) => (
          <button key={t} role="menuitem" onClick={() => { onClose(); fn(); }}>
            <span className="new-ic">{ic}</span><span><strong>{t}</strong><span className="muted small" style={{ display: "block" }}>{d}</span></span>
          </button>
        ))}
        {mobile && <button className="btn" style={{ marginTop: 6 }} onClick={onClose}>Annuler</button>}
      </div>
    </>
  );
}
