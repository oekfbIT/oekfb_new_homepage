import ApiService from "../network/ApiService";
import React, { useEffect, useState } from "react";
import "./PlayerAccount.css";

const date = value => value ? new Date(value).toLocaleDateString("de-AT") : "";
const kinds = { suspension: "Sperre", warning: "Verwarnung", fine: "Geldstrafe", dismissed: "Einstellung" };
const tabs = ["Kontakt", "Disziplin", "Posteingang"];

async function request(path, body, auth, method = body ? "POST" : "GET") {
  const response = await fetch(API + "/" + path, {
    method, cache: "no-store",
    headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
    body: body ? JSON.stringify(body) : undefined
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
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [email, setEmail] = useState("");
  useEffect(() => {
    if (!token) return;
    let active = true;
    request("player-account/preview", {token}).then(data => {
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
        await request("player-account/activate", {token, first: values.first, last: values.last, phone: values.phone, password: values.password});
        clearLink();
        setInfo(invite.change ? "Adresse bestätigt. Melde dich mit der neuen E-Mail an." : "Profil aktiviert. Du kannst dich jetzt anmelden.");
      } else if (profile) {
        await request("player-account/me", values, auth, "PATCH");
        setInfo(values.email.trim().toLowerCase() === profile.email ? "Kontaktdaten gespeichert." : "Telefon gespeichert. Bestätige deine neue E-Mail über den zugesandten Link. Bis dahin gilt die bisherige Adresse.");
        setProfile(await request("player-account/me", null, auth));
      } else {
        const bytes = new TextEncoder().encode(values.email.trim().toLowerCase() + ":" + values.password);
        const session = await request("app/auth/login", {}, "Basic " + btoa(String.fromCharCode(...bytes)));
        if (session?.user?.type !== "player") throw new Error("Bitte ein Spielerkonto verwenden.");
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
  const heading = profile?.name || (token ? invite?.change ? "E-Mail bestätigen" : "Spielerprofil erstellen" : "Spielerkonto");
  return <main className="pa-page"><div className="pa-card">
    <small>ÖKFB · MEIN PROFIL</small><h1>{heading}</h1>
    {profile && <nav>{tabs.map((name,i) => <button key={name} type="button" aria-pressed={i === tab} onClick={() => {setTab(i);setInfo("");setError("");}}>{name}</button>)}</nav>}
    {token && !invite && !error && <p>Einladung wird geprüft …</p>}
    {token && !invite && error && <button onClick={() => {clearLink();setError("");}}>Zur Anmeldung</button>}
    {(!token || invite) && tab === 0 && <form key={profile ? profile.email : invite ? "activate" : "login"} onSubmit={submit}>
      {invite && <p>{invite.name} · {invite.email}</p>}
      {invite && !invite.change && <>
        <label>Vorname<input name="first" autoComplete="given-name" maxLength={80} defaultValue={names[0]} required /></label>
        <label>Nachname<input name="last" autoComplete="family-name" maxLength={80} defaultValue={names.slice(1).join(" ")} required /></label>
      </>}
      {!invite && <label>E-Mail<input type="email" name="email" autoComplete="email" defaultValue={profile?.email || email} required /></label>}
      {(profile || (invite && !invite.change)) && <label>Telefon<input name="phone" type="tel" autoComplete="tel" placeholder="+43 660 1234567" defaultValue={profile?.phone} required /></label>}
      {!profile && !invite?.change && <label>Passwort<input type="password" autoComplete={invite ? "new-password" : "current-password"} name="password" minLength={invite ? 10 : 1} required /></label>}
      {invite && !invite.change && <><p>Mindestens 10 Zeichen, maximal 72 Bytes.</p><label>Passwort wiederholen<input type="password" name="confirm" autoComplete="new-password" required /></label></>}
      <button disabled={busy}>{busy ? "Bitte warten …" : profile ? "Änderungen speichern" : invite ? invite.change ? "Adresse bestätigen" : "Profil aktivieren" : "Anmelden"}</button>
    </form>}
    {profile && tab === 1 && <Discipline profile={profile} />}
    {profile && tab === 2 && (profile.inbox.length ? profile.inbox.map((item,i) => <article key={i}><strong>{item.title}</strong><p>{date(item.sent_at)}</p><p>{item.body}</p></article>) : <p>Du hast noch keine Nachrichten.</p>)}
    {error && <p role="alert">{error}</p>}{info && <p role="status">{info}</p>}
    {profile && <button type="button" className="pa-out" disabled={busy} onClick={logout}>Abmelden</button>}
  </div></main>;
}

const API = new ApiService().baseURL;
