import ApiService from "./ApiService";

const currentSeasonRequests = new Map();
let leagueSelectionRequest = null;

/**
 * ClientController class to interact with the Client API endpoints.
 */
class ClientController {
  constructor() {
    this.apiService = new ApiService();
  }

  /**
   * Fetch the homepage data for a specific league.
   * GET /home/league/:code
   * @param {string} code - League code.
   * @returns {Promise<Object>} Homepage data.
   */
  async fetchHomepageData(code) {
    return this.apiService.get(`webClient/home/league/${code}`);
  }

  /** Fetch managed public content, including rules and static homepage pages. */
  async fetchLegalDocument(documentType) {
    return this.apiService.get(`legal/${encodeURIComponent(documentType)}`);
  }

  /** Fetch the globally ordered sponsor and partner list. */
  async fetchAchievements(ownerType, ownerId) {
    const items = await this.apiService.get(`webClient/achievements/${ownerType}/${encodeURIComponent(ownerId)}`);
    return items.map(item => ({ ...item, imageUrl: item.image_url ?? item.imageUrl ?? null }));
  }

  /** Veo videos: full recording + clips of one match. */
  async fetchMatchVideos(matchId) {
    return this.apiService.get(`webClient/match/${encodeURIComponent(matchId)}/videos`);
  }

  async fetchPlayerClips(playerId) {
    return this.apiService.get(`webClient/player/${encodeURIComponent(playerId)}/clips`);
  }

  async fetchTeamClips(teamId) {
    return this.apiService.get(`webClient/team/${encodeURIComponent(teamId)}/clips`);
  }

  /** Videos page of a league: matches with video and all clips. */
  async fetchLeagueVideos(code) {
    return this.apiService.get(`webClient/videos/league/${encodeURIComponent(code)}`);
  }

  async fetchSponsors() {
    return this.apiService.get("webClient/sponsors");
  }

  /**
   * Fetch the league selection.
   * GET /selection
   * @returns {Promise<Object[]>} List of leagues.
   */
  async fetchLeagueSelection() {
    if (!leagueSelectionRequest) {
      leagueSelectionRequest = this.apiService
        .get("webClient/selection")
        .catch((error) => {
          leagueSelectionRequest = null;
          throw error;
        });
    }
    return leagueSelectionRequest;
  }

  /**
   * Fetch the Livescore Across Leagues.
   * GET /livescore
   * @returns {Promise<Object[]>} List of livescore matches short.
   */
  async livescore() {
    return this.apiService.get(`webClient/livescore`);
  }

  /**
   * Fetch the transfers.
   * GET webClient/transfers
   * @returns {Promise<Object[]>} List of transfers.
   */
  async fetchTransferList() {
    return this.apiService.get(`webClient/transfers`);
  }

  /**
   * Fetch the clubs of a specific league.
   * GET /clubs/league/:code
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} List of clubs.
   */
  async fetchLeagueClubs(code) {
    return this.apiService.get(`webClient/clubs/league/${code}`);
  }

  /**
   * Fetch a specific league.
   * Uses the allowlisted public league selection response.
   * @param {string} code - League code.
   * @returns {Promise<Object>} List of clubs.
   */
  async fetchLeague(code) {
    const leagues = await this.fetchLeagueSelection();
    const league = leagues.find((item) => item.code === code);
    if (!league) throw new Error("League not found");
    return league;
  }

  /**
   * Fetch a specific league.
   * Uses the allowlisted public league selection response.
   * @param {string} id - League code.
   * @returns {Promise<Object>} List of clubs.
   */
  async fetchLeagueID(id) {
    const leagues = await this.fetchLeagueSelection();
    const league = leagues.find((item) => item.id === id);
    if (!league) throw new Error("League not found");
    return league;
  }

  /**
   * Fetch details of a specific club.
   * GET /clubs/detail/:id
   * @param {string} id - Club ID.
   * @returns {Promise<Object>} Club details.
   */
  async fetchClubDetail(id) {
    return this.apiService.get(`webClient/clubs/detail/${id}`);
  }

  /**
   * Fetch the league table.
   * GET /table/league/:code
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} Table data.
   */
  async fetchTable(code) {
    return this.apiService.get(`webClient/table/league/${code}`);
  }

  /**
   * Fetch the current season's table for a league.
   * GET /leagues/:code/current-season/table
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} Current season table data.
   */
  async fetchCurrentSeasonTable(code) {
    return this.apiService.get(`webClient/leagues/${code}/current/table`);
  }

  /**
   * Fetch lightweight metadata for a league's active season.
   * GET /leagues/:code/current/season
   * @param {string} code - League code.
   * @returns {Promise<Object>} Active season metadata.
   */
  async fetchCurrentSeason(code) {
    if (!currentSeasonRequests.has(code)) {
      const request = this.apiService
        .get(`webClient/leagues/${code}/current/season`)
        .catch((error) => {
          currentSeasonRequests.delete(code);
          throw error;
        });
      currentSeasonRequests.set(code, request);
    }

    return currentSeasonRequests.get(code);
  }

  /**
   * Fetch news for a specific league.
   * GET /news/league/:code
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} List of news items.
   */
  async fetchLeagueNews(code) {
    return this.apiService.get(`webClient/news/league/${code}`);
  }

  /**
   * Fetch news for the Strafsenat.
   * GET /webClient/news/strafsenat?per=250
   * @returns {Promise<Object[]>} List of Strafsenat news items.
   */
  async fetchStrafsenatNews() {
    return this.apiService.get("webClient/news/strafsenat?per=250");
  }

  /**
   * Fetch details of a specific news item.
   * GET /news/detail/:id
   * @param {string} id - News item ID.
   * @returns {Promise<Object>} News item details.
   */
  async fetchNewsDetail(id) {
    return this.apiService.get(`webClient/news/detail/${id}?track=false`);
  }

  async recordNewsView(id) {
    return this.apiService.post(`webClient/news/${id}/views`);
  }

  /**
   * Fetch matches for the first season in a league.
   * GET /matches/league/:code
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} List of matches.
   */
  async fetchFirstSeasonMatches(code) {
    return this.apiService.get(`webClient/matches/league/${code}`);
  }

  /**
   * Fetch matches for the primary season in a league.
   * GET /matches/league/:code/primary
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} List of matches.
   */
  async fetchPrimarySeasonMatches(code) {
    return this.apiService.get(`webClient/matches/league/${code}/primary`);
  }

  /**
   * Fetch matches for the primary season in a league.
   * GET /matches/league/:code/all
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} List of matches.
   */
  async fetchAllSeasonMatches(code) {
    return this.apiService.get(`webClient/matches/league/${code}/index`);
  }

  /**
   * Fetch details of a specific match.
   * GET /match/detail/:id
   * @param {string} id - Match ID.
   * @returns {Promise<Object>} Match details.
   */
  async fetchMatchDetail(id) {
    return this.apiService.get(`webClient/match/detail/${id}`);
  }

  async fetchMatchPreview(id) {
    try { return await this.apiService.get(`webClient/match/${encodeURIComponent(id)}/preview`); }
    catch (error) { if (error.status === 404) return null; throw error; }
  }

  async fetchPreviewFeedback(id, version) {
    return this.apiService.get(`webClient/match/${encodeURIComponent(id)}/preview/feedback?preview_version=${encodeURIComponent(version)}`);
  }

  async submitPreviewFeedback(id, version, visitorId, vote) {
    return this.apiService.post(`webClient/match/${encodeURIComponent(id)}/preview/feedback`, {
      preview_version: version, visitor_id: visitorId, vote,
    });
  }

  async fetchMatchForm(id) {
    try { return await this.apiService.get(`webClient/match/${encodeURIComponent(id)}/form`); }
    catch (error) { if (error.status === 404) return { home: [], away: [], unavailable: true }; throw error; }
  }

  /**
   * Fetch details of a specific player.
   * GET /player/detail/:id
   * @param {string} id - Player ID.
   * @returns {Promise<Object>} Player details.
   */
  async fetchPlayerDetail(id) {
    return this.apiService.get(`webClient/player/detail/${id}`);
  }

  /** Fetch public team and player search results. */
  async fetchSearchResults(query) {
    return this.apiService.get(
      `webClient/search?query=${encodeURIComponent(query)}`
    );
  }

  /**
   * Fetch the goal leaderboard for a specific league.
   * GET /leaderboard/:id/goal
   * @param {string} id - League ID.
   * @returns {Promise<Object[]>} Goal leaderboard data.
   */
  async fetchGoalLeaderBoard(id) {
    return this.apiService.get(`webClient/leaderboard/${id}/goal`);
  }

  async fetchAssistLeaderBoard(id) {
    return this.apiService.get(`webClient/leaderboard/${id}/assist`);
  }

  /**
   * Fetch the goal leaderboard yellow Cards for a specific league.
   * GET /leaderboard/:id/yellowCard
   * @param {string} id - League ID.
   * @returns {Promise<Object[]>} YellowCard leaderboard data.
   */
  async fetchYellowCardLeaderBoard(id) {
    return this.apiService.get(`webClient/leaderboard/${id}/yellowCard`);
  }

  /**
   * Fetch the red card leaderboard for a specific league.
   * GET /leaderboard/:id/redCard
   * @param {string} id - League ID.
   * @returns {Promise<Object[]>} Red card leaderboard data.
   */
  async fetchRedCardLeaderBoard(id) {
    return this.apiService.get(`webClient/leaderboard/${id}/redCard`);
  }

  /**
   * Fetch the yellow card leaderboard for a specific league.
   * GET /leaderboard/:id/yellowCard
   * @param {string} id - League ID.
   * @returns {Promise<Object[]>} Yellow card leaderboard data.
   */
  async fetchYellowRedCardLeaderBoard(id) {
    return this.apiService.get(`webClient/leaderboard/${id}/yellowRedCard`);
  }

  /**
   * Fetch blocked players for a specific league.
   * GET /blocked/league/:code
   * @param {string} code - League code.
   * @returns {Promise<Object[]>} List of blocked players.
   */
  async fetchBlockedPlayers(code) {
    return this.apiService.get(`webClient/blocked/league/${code}`);
  }

  /**
   * Fetch A Transfer Request Data.
   * GET /transfers/:id
   * @param {string} id - Transfer ID.
   * @returns {Promise<Object>} Transfer details.
   */
  async fetchTransfer(id, token) {
    return this.apiService.get(`email-actions/transfer/${encodeURIComponent(id)}`, { "X-Email-Action-Token": token });
  }

  /**
   * Fetch A Postpone Request Data.
   * GET /postpone/:id
   * @param {string} id - Postpone ID.
   * @returns {Promise<Object>} postpone details.
   */
  async fetchPostpone(id, token) {
    return this.apiService.get(`email-actions/postpone/${encodeURIComponent(id)}`, { "X-Email-Action-Token": token });
  }

  /**
   * Confirm A Transfer Request.
   * GET /transfers/confirm/:id
   * @param {string} id - Transfer ID.
   * @returns {Promise<Object>} Transfer details.
   */
  async confirmTransfer(id, token) {
    return this.apiService.post(`email-actions/transfer/${encodeURIComponent(id)}/confirm`, null, { "X-Email-Action-Token": token });
  }

  /**
   * Confirm A Postpone Request.
   * GET /postpone/confirm/:id
   * @param {string} id - postpone ID.
   * @returns {Promise<Object>} postpone details.
   */
  async approvePostpone(id, token) {
    return this.apiService.post(`email-actions/postpone/${encodeURIComponent(id)}/approve`, null, { "X-Email-Action-Token": token });
  }

  /**
   * Decline A Postpone Request.
   * GET /postpone/confirm/:id
   * @param {string} id - postpone ID.
   * @returns {Promise<Object>} postpone details.
   */
  async denyPostpone(id, token) {
    return this.apiService.post(`email-actions/postpone/${encodeURIComponent(id)}/deny`, null, { "X-Email-Action-Token": token });
  }

  /**
   * Decline A Transfer Request.
   * GET /transfers/deny/:id
   * @param {string} id - Transfer ID.
   * @returns {Promise<Object>} Transfer details.
   */
  async rejectTransfer(id, token) {
    return this.apiService.post(`email-actions/transfer/${encodeURIComponent(id)}/reject`, null, { "X-Email-Action-Token": token });
  }

  /**
   * Register a new user.
   * POST /client/homepage/register
   *
   * @param {Object} registrationData - Registration data.
   * @param {Object} registrationData.primaryContact - Primary contact information.
   * @param {string} registrationData.primaryContact.first - First name.
   * @param {string} registrationData.primaryContact.last - Last name.
   * @param {string} registrationData.primaryContact.phone - Phone number.
   * @param {string} registrationData.primaryContact.email - Email address.
   * @param {string} registrationData.primaryContact.identification - Identification.
   * @param {Object} registrationData.secondaryContact - Secondary contact information.
   * @param {string} registrationData.secondaryContact.first - First name.
   * @param {string} registrationData.secondaryContact.last - Last name.
   * @param {string} registrationData.secondaryContact.phone - Phone number.
   * @param {string} registrationData.secondaryContact.email - Email address.
   * @param {string} registrationData.secondaryContact.identification - Identification.
   * @param {string} registrationData.teamName - Team name.
   * @param {string} registrationData.verein - Verein.
   * @param {string} registrationData.bundesland - Bundesland.
   * @param {string} registrationData.type - Type (e.g., "privat").
   * @param {boolean} registrationData.acceptedAGB - Whether the AGB terms are accepted.
   * @param {string} registrationData.referCode - Referral code.
   * @param {string} registrationData.initial_password - Initial password.
   *
   * @returns {Promise<Object>} Registration response.
   */
  async register(registrationData) {
    return this.apiService.post("client/homepage/register", registrationData);
  }

  /**
   * Verify a user's email address (App endpoint, NOT webClient).
   * GET /app/application/user/verify/:token
   * @param {string} token - Verification token (last segment from verify URL).
   * @returns {Promise<Object>} Verification response.
   */
  async verifyUserEmail(token) {
    if (!token || typeof token !== "string") {
      throw new Error("Missing or invalid verification token.");
    }
    return this.apiService.get(
      `app/application/user/verify/${encodeURIComponent(token)}`,
    );
  }

}

export default ClientController;
