import { getTeamDisplayName } from "../../utils/teamUtils";
import { useEffect, useMemo, useRef, useState } from "react";
import TeamForm from "../../components/TeamForm/TeamForm";
import PreviewFeedback from "../../components/PreviewFeedback/PreviewFeedback";
import { useNavigate, useParams } from "react-router-dom";
import { useWindowWidth } from "../../breakpoints";
import { BlankettCell } from "../../components/DivWrapper";
import { EventRow } from "../../components/EventRow";
import { Footer } from "../../components/Footer";
import LoadingIndicator from "../../components/LoadingIndicator/LoadingIndicator";
import { Navigation } from "../../components/Navigation";
import { TeamDetailSquadWrapper } from "../../components/TeamDetailSquadWrapper";
import { DesktopNav } from "../../components/ViewDefaultWrapper";
import ClientController from "../../network/ClientController";
import { formatMatchDate, formatMatchTime } from "../../utils/matchUtils";
import "./style.css";
import { recordMatchOpen } from "../../components/Videos/playback";
import MatchHighlights from "../../components/Videos/MatchHighlights";
import { useMatchVeo } from "../../components/MatchAnalysis/useMatchVeo";
import SegmentedControl from "../../components/MatchAnalysis/SegmentedControl";
import StatsPanel from "../../components/MatchAnalysis/StatsPanel";
import ShotMap from "../../components/MatchAnalysis/ShotMap";
import PassMap from "../../components/MatchAnalysis/PassMap";
import PossessionPanel from "../../components/MatchAnalysis/PossessionPanel";
import "../../components/MatchAnalysis/style.css";

type MatchTab = "stats" | "lineup" | "timeline" | "highlights" | "shots" | "passes" | "possession";
import { useMatchStatusText } from "../../hooks/useMatchStatusText";

export const ElementGameReport = (): JSX.Element => {
  const navigate = useNavigate();
  const { id } = useParams();
  const screenWidth = useWindowWidth();
  const isMobile = screenWidth < 900;
  const clientController = useMemo(() => new ClientController(), []);

  const [gameData, setGameData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<any>(null);
  const [form, setForm] = useState<any>({ home: [], away: [], loading: true });
  const veo = useMatchVeo(id);
  const [tab, setTab] = useState<MatchTab>("timeline");
  const [previewError, setPreviewError] = useState(false);
  useEffect(() => {
    if ((tab === "stats" && !veo.stats) ||
        (tab === "highlights" && !veo.clips.length && !veo.recordingUrl) ||
        (["shots", "passes", "possession"].includes(tab) && !veo.analytics)) {
      setTab("timeline");
    }
  }, [tab, veo]);

  const opened = useRef<string | null>(null);
  useEffect(() => {
    const key = id?.toLowerCase();
    if (!key || gameData?.id?.toLowerCase() !== key || opened.current === key) return;
    opened.current = key;
    recordMatchOpen(key);
  }, [id, gameData?.id]);

  const status = gameData?.status;
  const showPreview = Boolean(id && gameData?.id?.toLowerCase() === id.toLowerCase() && status === "pending");

  useEffect(() => {
    let cancelled = false;
    setPreview(null);
    setPreviewError(false);
    if (!id || !showPreview) return undefined;
    clientController.fetchMatchPreview(id).then(
      (article) => { if (!cancelled) setPreview(article); },
      () => { if (!cancelled) setPreviewError(true); }
    );
    return () => { cancelled = true; };
  }, [id, clientController, showPreview]);

  useEffect(() => {
    let cancelled = false;
    setForm({ home: [], away: [], loading: true });
    if (!id) return undefined;
    clientController.fetchMatchForm(id).then(
      (history) => { if (!cancelled) setForm(history); },
      () => { if (!cancelled) setForm({ home: [], away: [], unavailable: true }); }
    );
    return () => { cancelled = true; };
  }, [id, clientController]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setGameData(null);
    const fetchGameData = async () => {
      if (!id) {
        console.error("No match ID found in the URL.");
        setLoading(false);
        return;
      }

      try {
        const matchDetail = await clientController.fetchMatchDetail(id);

        let homeScore = 0;
        let awayScore = 0;

        const events = matchDetail.events || [];
        const homePlayers = (matchDetail.home_blanket?.players || []).map((p: any) => p.id);
        const awayPlayers = (matchDetail.away_blanket?.players || []).map((p: any) => p.id);
        const assistByGoal = new Map(events.filter((event: any) => event.type === "assist")
          .map((event: any) => [event.goal_event_id, event]));
        const updatedEvents = events.filter((event: any) => event.type !== "assist")
          .sort((a: any, b: any) => Number(a.minute?.$numberLong || a.minute) - Number(b.minute?.$numberLong || b.minute))
          .map((event: any) => {
            let assign = event.assign || null;
            if (!assign) {
              if (homePlayers.includes(event.player?.id)) assign = "home";
              else if (awayPlayers.includes(event.player?.id)) assign = "away";
              if (event.type === "goal" && event.own_goal) assign = assign === "home" ? "away" : assign === "away" ? "home" : null;
            }

            let scoreAtTime = `${homeScore} - ${awayScore}`;
            if (event.type === "goal") {
              if (assign === "home") homeScore++;
              else if (assign === "away") awayScore++;
              scoreAtTime = `${homeScore} - ${awayScore}`;
            }

            const assist = event.type === "goal" ? assistByGoal.get(event.id ?? event._id) : undefined;
            return { ...event, assign, scoreAtTime, assist };
          });

        if (!cancelled) setGameData({ ...matchDetail, events: updatedEvents });
      } catch (error) {
        console.error("Error fetching Match details:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchGameData();
    return () => { cancelled = true; };
  }, [id, clientController]);
  const statusText = useMatchStatusText(
    status || "",
    gameData?.first_half_date,
    gameData?.second_half_date,
    gameData?.details?.date
      ? `${formatMatchDate(gameData.details.date)} - ${formatMatchTime(
          gameData.details.date
        )}`
      : "Datum nicht Zugewiesen"
  );

  if (loading) return  <LoadingIndicator/> ;
  if (!gameData) return <div>No game data available.</div>;

  const names = { home: getTeamDisplayName(gameData.home_blanket), away: getTeamDisplayName(gameData.away_blanket) };
  const lineups = { home: gameData.home_blanket?.players ?? [], away: gameData.away_blanket?.players ?? [] };
  const tabOptions: { value: MatchTab; label: string }[] = [
    ...(veo.stats ? [{ value: "stats" as MatchTab, label: "Statistik" }] : []),
    { value: "lineup", label: "Aufstellung" },
    { value: "timeline", label: "Timeline" },
    ...(veo.clips.length || veo.recordingUrl ? [{ value: "highlights" as MatchTab, label: "Highlights" }] : []),
    ...(veo.analytics ? [
      { value: "shots" as MatchTab, label: "Schusskarte" },
      { value: "passes" as MatchTab, label: "Pässe" },
      { value: "possession" as MatchTab, label: "Ballbesitz" },
    ] : []),
  ];

  return (
    <div className="element-game-report">
      {isMobile ? <Navigation /> : <DesktopNav />}

      <div className="game-report-wrapper">
        <div className="game-report-wrapper-2">
          <div className="match-overview-card">
            <div className="game-report-middle">
            <div className="away-team-2">
              <div className="team-identity team-identity-home">
                <div
                  className="club-img-2"
                  style={{
                    backgroundImage: `url(${gameData.home_blanket?.logo})`,
                  }}
                />
                <div className="title">{getTeamDisplayName(gameData.home_blanket)}</div>
              </div>
              <TeamForm items={form.home} teamName={getTeamDisplayName(gameData.home_blanket)} unavailable={form.unavailable} loading={form.loading} />
            </div>

            <div className="score-wrapper">
              <div className="margin">
                <div className="background-2">
                  <div className="container-5">
                    <div className="container-6"></div>
                    <div className="container-7">
                      <div className="title white">
                        {gameData.score?.home}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="margin">
                <div className="background-3">
                  <div className="container-5">
                    <div className="container-8"></div>
                    <div className="container-7">
                      <div className="title">
                        {gameData.score?.away}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="away-team-2">
              <div className="team-identity team-identity-away">
                <div
                  className="club-img-2"
                  style={{
                    backgroundImage: `url(${gameData.away_blanket?.logo})`,
                  }}
                />
                <div className="title">{getTeamDisplayName(gameData.away_blanket)}</div>
              </div>
              <TeamForm items={form.away} teamName={getTeamDisplayName(gameData.away_blanket)} unavailable={form.unavailable} loading={form.loading} />
            </div>
          </div>
          </div>

          <div className="match-summary-card">
                <div className="game-setting-wrapper">
                  <div className="setting-wrapper">
                    <div className="h3">
                      {gameData.details?.date
                        ? `${formatMatchDate(gameData.details.date)} - ${formatMatchTime(
                            gameData.details.date
                          )}`
                        : "Datum nicht Zugewiesen"}
                    </div>
                  </div>
                </div>

                <div className="setting-wrapper">
                  <div className="h3">{statusText}</div>
                </div>

                <div className="stadium-wrapper">
                  <div className="stadium-img">
                    <div className="dfl-image">
                      <div className="DFL-STA-b-png" />
                    </div>
                  </div>
                  <div className="h3">
                    {gameData.details.location}
                  </div>
                </div>

                {showPreview && preview?.text && <section className="match-preview-copy" aria-label="Spielvorschau">
                  {preview.text.split(/\n\s*\n/).filter(Boolean).map((paragraph: string, index: number) => <p key={index}>{paragraph}</p>)}
                  {id && <PreviewFeedback matchId={id} version={preview.feedback_version || preview.feedbackVersion} />}
                </section>}
                {showPreview && previewError && <p className="match-preview-copy__error" role="status">Die Spielvorschau konnte nicht geladen werden.</p>}
                <div className="ma-tabs">
                  <SegmentedControl value={tab} onChange={setTab} options={tabOptions} />
                </div>
          </div>

          {tab === "timeline" && (
          <div className="game-report-bottom event-list">
            <div className="game-report-match">
              {gameData.events.map((ev: any) => (
                <EventRow
                  key={ev.id ?? ev._id}
                  className="design-component-instance-node-2"
                  event={ev}
                  homeID={ev.home}
                  awayID={ev.away}
                />
              ))}
            </div>
          </div>
          )}
          {tab !== "timeline" && tab !== "lineup" && (
            <div className="ma-body">
              {tab === "stats" && veo.stats && <StatsPanel stats={veo.stats} names={names} />}
              {tab === "highlights" && (veo.clips.length > 0 || veo.recordingUrl) && <div className="ma-panel"><MatchHighlights data={veo} names={names} lineups={lineups} /></div>}
              {tab === "shots" && veo.analytics && <ShotMap analytics={veo.analytics} names={names} lineups={lineups} />}
              {tab === "passes" && veo.analytics && <PassMap analytics={veo.analytics} names={names} />}
              {tab === "possession" && veo.analytics && <PossessionPanel analytics={veo.analytics} stats={veo.stats} names={names} />}
            </div>
          )}
        </div>
      </div>

      {tab === "lineup" && (
      <div className="team-detail-squad-17">
        <div className="team-detail-team-5">
          <div className="team-detail-squad-18">
            <div className="container-9">
              <div className="team-detail-squad-19">
                <TeamDetailSquadWrapper
                  className="design-component-instance-node-2"
                  clubImgClassName="team-detail-squad-header"
                  teamName={getTeamDisplayName(gameData.home_blanket)}
                  trikot={gameData.home_blanket?.dress}
                  teamLogo={gameData.home_blanket?.logo}
                  assign="home"
                />
                <div className="team-detail-squad-20">
                  {gameData.home_blanket?.players?.length > 0 ? (
                    gameData.home_blanket.players.map((player: any) => (
                      <BlankettCell
                        key={player.id}
                        className="design-component-instance-node-2"
                        flagiconClassName="team-detail-squad-22"
                        flagiconClassNameOverride="team-detail-squad-23"
                        frameClassName="team-detail-squad-instance"
                        frameClassNameOverride="team-detail-squad-21"
                        teamDetailSquadClassName="team-detail-squad-cell-instance"
                        playerName={player.name}
                        playerImage={player.image}
                        playerNumber={player.number}
                        playerId={player.id}
                      />
                    ))
                  ) : (
                    <div className="empty-squad">Blankett noch nicht ausgefüllt</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="team-detail-squad-18">
            <div className="container-9">
              <div className="team-detail-squad-19">
                <TeamDetailSquadWrapper
                  className="design-component-instance-node-2"
                  clubImgClassName="team-detail-squad-header"
                  teamName={getTeamDisplayName(gameData.away_blanket)}
                  teamLogo={gameData.away_blanket?.logo}
                />
                <div className="team-detail-squad-20">
                  {gameData.away_blanket?.players?.length > 0 ? (
                    gameData.away_blanket.players.map((player: any) => (
                      <BlankettCell
                        key={player.id}
                        className="design-component-instance-node-2"
                        flagiconClassName="team-detail-squad-22"
                        flagiconClassNameOverride="team-detail-squad-23"
                        frameClassName="team-detail-squad-instance"
                        frameClassNameOverride="team-detail-squad-21"
                        teamDetailSquadClassName="team-detail-squad-cell-instance"
                        playerName={player.name}
                        playerImage={player.image}
                        playerNumber={player.number}
                        playerId={player.id}
                      />
                    ))
                  ) : (
                    <div className="empty-squad">Blankett noch nicht ausgefüllt</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      <Footer />
    </div>
  );
};
