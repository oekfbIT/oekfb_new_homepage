import ApiService from "../network/ApiService";
import React, { useEffect, useState } from "react";
import "./PlayerAccount.css";

const date = value => value ? new Date(value).toLocaleDateString("de-AT") : "";
const kinds = { suspension: "Sperre", warning: "Verwarnung", fine: "Geldstrafe", dismissed: "Einstellung" };
const tabs = ["Übersicht", "Kontaktdaten", "Strafsenat", "Posteingang"];
const documents = { privacy: "Datenschutzerklärung", ligaordnung: "Ligaordnung", regeln: "Spielregeln" };

function Overview({profile,auth}) {
  const [data,setData] = useState(null);
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    request("player-account/dashboard", null, auth).then(result => {
      if (active) setData(result);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [auth]);
  const game = data?.fixture;
  const stats = data?.stats;
  return <>
    <div className="pa-player">
      {data?.image && <img src={data.image} alt="" />}
      <div><h2>{profile.name}</h2><p>{[data?.position, data?.number && "#"+data.number, profile.eligibility].filter(Boolean).join(" · ")}</p></div>
    </div>
    {data?.team && <div className="pa-club">{data.team.logo && <img src={data.team.logo} alt="" />}<b>{data.team.name}</b></div>}
    {!data && <p>{failed ? "Spieldaten derzeit nicht verfügbar." : "Spieldaten werden geladen …"}</p>}
    {stats && <div className="pa-stats">{[["Spiele",stats.matches_played],["Tore",stats.goals_scored],["Assists",stats.assists]].map(([label,value])=>
      <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>}
    {data && <section className="pa-next"><h2>Nächstes Spiel</h2>
      {game ? <>
        <p>{new Date(game.date).toLocaleString("de-AT",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Vienna"})} Uhr</p>
        <div>{[game.home,game.away].map(team => <div key={team.id}>{team.logo && <img src={team.logo} alt="" />}<b>{team.name}</b></div>)}</div>
        {game.location && <p>{game.location}</p>}
        {game.number != null && <strong>Aufgestellt · Nr. {game.number}</strong>}
      </> : <p>Kein kommendes Spiel angesetzt.</p>}
    </section>}
  </>;
}

async function request(path, body, auth, method = body ? "POST" : "GET") {
  const response = await fetch(API + "/" + path, {
    method, cache: "no-store",
    headers: { ...(body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(auth ? { Authorization: auth } : {}) },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(response.status === 401 ? "E-Mail oder Passwort ungültig." : result?.reason || "Anfrage fehlgeschlagen.");
  return result;
}

function Discipline({ profile }) {
  return <section>
    <h2>{profile.eligibility}</h2>
    {profile.blocked_until && <p>Gesperrt bis {date(profile.blocked_until)}</p>}
    {!profile.decisions.length && !profile.suspensions.length && <p>Keine Entscheidungen oder Sperren vorhanden.</p>}
    {profile.decisions.map(({ verdict: v, issued_at, final }, index) => <article key={index}>
      <strong>{kinds[v.kind]} · {final ? "Endgültig" : "Vorläufig"}</strong>
      <p>{date(issued_at)} · {v.reason}</p>
      {v.amount_cents && <p>{(v.amount_cents / 100).toLocaleString("de-AT", {style:"currency", currency:"EUR"})}</p>}
      {v.match_count && <p>{v.match_count} Spiel(e)</p>}
      {v.ends_at && <p>{date(v.starts_at)} – {date(v.ends_at)}</p>}
    </article>)}
    {profile.suspensions.length > 0 && <h2>Sperrverlauf</h2>}
    {profile.suspensions.map((s, i) => <article key={i}>
      <strong>{{active:"Aktiv", past:"Beendet", upcoming:"Bevorstehend"}[s.status] || "Sperre"}</strong>
      <p>{s.starts_at && "Ab " + date(s.starts_at)} {s.ends_at && "bis " + date(s.ends_at)}</p>
      {s.remaining != null && <p>Noch {s.remaining} Spiel(e)</p>}
    </article>)}
  </section>;
}

export default function PlayerAccount() {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.split("?").pop().replace(/^#/, "")).get("token"));
  const [invite, setInvite] = useState(null);
  const [profile, setProfile] = useState(null);
  const [auth, setAuth] = useState("");
  const [accepted,setAccepted] = useState(false);
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [email, setEmail] = useState("");
  useEffect(() => {
    if (!token) return;
    let active = true;
    request("player-account/preview", {token}).then(data => {
      if (!data.change && !data.legal?.revision) throw new Error("Die Anmeldedokumente sind noch nicht verfügbar. Bitte später erneut versuchen.");
      if (active) { setInvite(data); setEmail(data.email); }
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [token]);

  function clearLink() {
    window.history.replaceState(window.history.state, "", window.location.pathname + (window.location.hash.startsWith("#/") ? "#/spielerkonto" : ""));
    setToken(null);
    setInvite(null);
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setInfo(""); setError("");
    try {
      if (invite) {
        if (!invite.change && values.password !== values.confirm) throw new Error("Die Passwörter stimmen nicht überein.");
        if (!invite.change && !accepted) throw new Error("Bitte die Dokumente bestätigen.");
        const payload = {token, accepted, revision:invite.legal?.revision, first: values.first, last: values.last, phone: values.phone, password: values.password};
        let body = payload;
        if (invite.registration) {
          if (!values.identification?.size || values.identification.size > 10 * 1024 * 1024) throw new Error("Bitte einen Ausweis bis 10 MB hochladen.");
          const { number, position, birthday, nationality } = values;
          body = new FormData();
          body.append("payload", JSON.stringify({...payload, details:{number,position,birthday,nationality}}));
          body.append("identification", values.identification);
        }
        await request("player-account/activate", body);
        clearLink();
        setInfo(invite.change ? "Adresse bestätigt. Melde dich mit der neuen E-Mail an." : "Profil aktiviert. Du kannst dich jetzt anmelden.");
      } else if (profile) {
        await request("player-account/me", values, auth, "PATCH");
        setInfo(values.email.trim().toLowerCase() === profile.email ? "Kontaktdaten gespeichert." : "Telefon gespeichert. Bestätige deine neue E-Mail über den zugesandten Link. Bis dahin gilt die bisherige Adresse.");
        setProfile(await request("player-account/me", null, auth));
      } else {
        const bytes = new TextEncoder().encode(values.email.trim().toLowerCase() + ":" + values.password);
        const session = await request("app/auth/login?role=player", {}, "Basic " + btoa(String.fromCharCode(...bytes)));
        if (session?.user?.type !== "player" || !session.token) throw new Error("Bitte ein Spielerkonto verwenden.");
        const bearer = "Bearer " + session.token;
        setProfile(await request("player-account/me", null, bearer));
        setAuth(bearer);
      }
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try { await request("player-account/logout", {}, auth); }
    catch { setError("Lokal abgemeldet. Die Sitzung konnte am Server nicht beendet werden."); }
    finally { setProfile(null); setInfo(""); setAuth(""); setBusy(false); setTab(0); }
  }
  const names = invite?.name.trim().split(/\s+/) || [];
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const title = document.title;
    document.title = "ÖKFB · Spielerbereich";
    document.documentElement.classList.add("is-admin");
    const escape = e => { if (e.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", escape);
    return () => {
      document.title = title;
      document.documentElement.classList.remove("is-admin");
      window.removeEventListener("keydown", escape);
    };
  }, []);
  const content = <>
    {(!token || invite) && (!profile || tab === 1) && <form key={profile ? profile.email : invite ? "activate" : "login"} onSubmit={submit}>
      {invite && <p>{invite.name} · {invite.email}</p>}
      {invite && !invite.change && <>
        <label className="a-field"><span className="a-field__l">Vorname</span><input name="first" autoComplete="given-name" maxLength={80} defaultValue={names[0]} required /></label>
        <label className="a-field"><span className="a-field__l">Nachname</span><input name="last" autoComplete="family-name" maxLength={80} defaultValue={names.slice(1).join(" ")} required /></label>
      </>}
      {invite?.registration && <>
        <label className="a-field"><span className="a-field__l">Geburtsdatum</span><input type="date" name="birthday" autoComplete="bday" min="1940-01-01" max={`${new Date().getFullYear() - 10}-12-31`} required /></label>
        <label className="a-field"><span className="a-field__l">Nationalität</span><input name="nationality" minLength={2} maxLength={80} required /></label>
        <label className="a-field"><span className="a-field__l">Position</span><select name="position" required defaultValue=""><option value="" disabled>Bitte auswählen</option><option>Feldspieler</option><option>Tormann</option></select></label>
        <label className="a-field"><span className="a-field__l">Rückennummer</span><input type="number" name="number" min="1" max="99" required /></label>
        <label className="a-field"><span className="a-field__l">Ausweis · JPG, PNG oder PDF bis 10 MB</span><input type="file" name="identification" accept="image/jpeg,image/png,application/pdf" required /></label>
      </>}
      {!invite && <label className="a-field"><span className="a-field__l">E-Mail</span><input type="email" name="email" autoComplete="email" defaultValue={profile?.email || email} required /></label>}
      {(profile || (invite && !invite.change)) && <label className="a-field"><span className="a-field__l">Telefon</span><input name="phone" type="tel" autoComplete="tel" placeholder="+43 660 1234567" defaultValue={profile?.phone} required /></label>}
      {!profile && !invite?.change && <label className="a-field"><span className="a-field__l">Passwort</span><input type="password" autoComplete={invite ? "new-password" : "current-password"} name="password" minLength={invite ? 10 : 1} required /></label>}
      {invite && !invite.change && <><small>Mindestens 10 Zeichen, maximal 72 Bytes.</small><label className="a-field"><span className="a-field__l">Passwort wiederholen</span><input type="password" name="confirm" autoComplete="new-password" required /></label></>}
      {invite && !invite.change && <fieldset className="pa-legal">
        <legend>Datenschutz und Regelwerk</legend>
        {Object.entries(documents).map(([key,title])=><details key={key}>
          <summary>{title}</summary>
          <div tabIndex={0}>{invite.legal.documents[key].map((section,i)=><article key={i}><strong>{section.title}</strong><p>{section.content}</p></article>)}</div>
        </details>)}
        <label><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)} />
          <span>Ich habe die Datenschutzerklärung zur Kenntnis genommen und akzeptiere die Ligaordnung und die Spielregeln des ÖKFB.</span>
        </label>
      </fieldset>}
      <button className="a-btn a-btn--primary a-btn--lg" disabled={busy || (invite && !invite.change && !accepted)}>{busy ? "Bitte warten …" : profile ? "Änderungen speichern" : invite ? invite.change ? "Adresse bestätigen" : "Profil aktivieren" : "Anmelden"}</button>
    </form>}
    {profile && tab === 0 && <Overview profile={profile} auth={auth} />}
    {profile && tab === 2 && <Discipline profile={profile} />}
    {profile && tab === 3 && (profile.inbox.length ? profile.inbox.map((item,i) => <article key={i}><strong>{item.title}</strong><p>{date(item.sent_at)}</p><p>{item.body}</p></article>) : <p>Du hast noch keine Nachrichten.</p>)}
    {error && <p role="alert">{error}</p>}{info && <p role="status">{info}</p>}
  </>;
  if (!profile) return <main className="a-login pa">
    <section className="a-login__box">
      <div className="pa-brand"><img src={LOGO_URL} alt="ÖKFB" className="a-login__logo" /><strong>Spielerbereich</strong></div>
      <h1>{token ? invite?.change ? "E-Mail bestätigen" : "Spielerprofil erstellen" : "Als Spieler anmelden"}</h1>
      {!token && !info && <p>Dein Verein kann dir eine Einladung zur Aktivierung schicken.</p>}
      {token && !invite && !error && <p>Einladung wird geprüft …</p>}
      {token && !invite && error && <button className="a-btn" onClick={() => {clearLink();setError("");}}>Zur Anmeldung</button>}
      {content}
      <a className="pa-link" href="/">← Zur Website</a>
    </section>
  </main>;

  const initials = profile.name.split(/\s+/).map(part => part[0]).slice(0,2).join("");
  const paths = ["M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z","M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0", "M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M9 12l2 2 4-5","M2 5h20v14H2z M2 6l10 7L22 6"];
  return <div className="a-app pa">
    <aside className={"a-side"+(menu?" open":"")}>
      <a href="/" className="a-side__logo"><img src={LOGO_URL} alt="ÖKFB"/><span>Spieler</span></a>
      <div className="pa-owner"><strong>{initials}</strong><div><b>{profile.name}</b><small>{profile.eligibility}</small></div></div>
      <nav className="a-side__g" aria-label="Spielerbereich">
        <small>Mein Profil</small>
        {tabs.map((name,i)=><button key={name} className={"a-side__l"+(tab===i?" on":"")} aria-current={tab===i?"page":undefined} onClick={()=>{setTab(i);setError("");setInfo("");setMenu(false)}}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d={paths[i]}/></svg>
          {name}{i===3 && profile.inbox.length>0 && <b>{profile.inbox.length}</b>}
        </button>)}
        <a href="/" className="a-side__l">← Zur Website</a>
      </nav>
    </aside>
    {menu && <button className="a-scrim" aria-label="Menü schließen" onClick={()=>setMenu(false)}/>}
    <div className="a-main">
      <header className="a-top">
        <button className="a-btn a-burger" aria-expanded={menu} aria-label="Menü" onClick={()=>setMenu(!menu)}>☰</button>
        <strong>Spielerbereich</strong>
        <div className="a-top__me"><span className="a-top__name"><b>{profile.name}</b><small>Spielerkonto</small></span>
          <button className="a-btn" disabled={busy} onClick={logout}>Abmelden</button>
        </div>
      </header>
      <main className="a-content">
        <h1>{tabs[tab]}</h1>
        <section className="a-card pa-panel">
          {tab===1 && <><h2>Kontaktdaten</h2><p>Eine neue E-Mail-Adresse wird erst nach Bestätigung für die Anmeldung verwendet.</p></>}
          {content}
        </section>
      </main>
    </div>
  </div>;
}
const LOGO_URL = "https://firebasestorage.googleapis.com/v0/b/oekfbbucket.appspot.com/o/adminfiles%2Fhomepage%2Ffooterlogo.png?alt=media&token=a7353143-33df-4a6b-9f82-db7bcbd8bb0b";
const API = new ApiService().baseURL;
