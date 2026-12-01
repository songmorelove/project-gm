"use client";

import { withoutTracking } from "@/application/tracking-params";
import Image from "next/image";
import {MatchdayHub} from './matchday-hub';
import {OppositionReport} from './opposition-report';
import {usePublicFootballContext,PublicContextUnavailable} from './public-football-context';
import {PublicSquad} from './public-squad';
import {PresentationTactics} from './presentation-tactics';
import {PlayerMatchHistory} from './player-match-history';
import {WorkspaceTopControls} from './workspace-top-controls';
import {positionGroup} from "./squad-filters";
import { TrainingCalendarAgenda } from './training-calendar';
import { useClubWorkspace } from './club-workspace';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Clock3,
  LayoutGrid,
  MapPin,
  ShieldCheck,
  Star,
  Trophy,
  UserRound,
  UsersRound,
} from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  Competition,
  DataStatus,
  Fixture,
  FixtureSource,
  SquadPlayer,
  SquadDepth,
  SquadSeason,
} from "@/application/contracts";
import { SquadPlanner } from "./squad-planner";
import { PlayerSearch } from "./player-search";

const positionOrder = ["GK", "RB", "CB", "LB", "DM", "CM", "AM", "RW", "LW", "ST"];
const policeTeroCrestUrl = "/assets/clubs/police-tero.png";

type SortKey =
  | "number"
  | "player"
  | "position"
  | "nationality"
  | "age"
  | "height"
  | "foot"
  | "salary"
  | "contract"
  | "appearances"
  | "goals"
  | "assists"
  | "rating"
  | "form";

type SortDirection = "asc" | "desc";
type AppView = "squad" | "tactics" | "opposition" | "calendar" | "fixtures" | "competitions" | "players";

function getAge(dateOfBirth: string | null, cutoff: string) {
  if (!dateOfBirth) return null;
  const parts=/^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(cutoff);
  const monthIndex=parts?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(parts[2]):-1;
  if(!parts||monthIndex<0)return null;
  const today = new Date(Date.UTC(Number(parts[3]),monthIndex,Number(parts[1])));
  const dob = new Date(`${dateOfBirth}T00:00:00Z`);
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const month = today.getUTCMonth() - dob.getUTCMonth();
  if (month < 0 || (month === 0 && today.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age;
}

function formatDate(date: string | null) {
  if (!date) return "Unknown";
  const [year, month, day] = date.split("-");
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${day} ${monthNames[Number(month) - 1]} ${year}`;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}


function getStat(
  player: SquadPlayer,
  key: "appearances" | "substituteAppearances" | "goals" | "assists",
  competitiveMatchesPlayed = 0,
) {
  const value = player[key];
  if (value != null) return value;
  return competitiveMatchesPlayed === 0 ? 0 : null;
}

function StatusBadge({ status, compact = false }: { status: DataStatus; compact?: boolean }) {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <span className="status-dot" />
      {compact ? status.slice(0, 3).toUpperCase() : status}
    </span>
  );
}

function ValueLine({ label, value, status }: { label: string; value: string; status?: DataStatus }) {
  return (
    <div className="detail-line">
      <span>{label}</span>
      <strong>{value}</strong>
      {status ? <StatusBadge status={status} compact /> : null}
    </div>
  );
}

function PlayerPortrait({ player, large = false }: { player: SquadPlayer; large?: boolean }) {
  if (player.photoUrl) {
    return <Image alt={`${player.name} portrait`} className={large ? "player-portrait large" : "player-portrait"} height={large ? 174 : 36} src={player.photoUrl} unoptimized width={large ? 142 : 32} />;
  }

  return (
    <div className={large ? "portrait-placeholder large" : "portrait-placeholder"} aria-label={`${player.name} portrait placeholder`}>
      {large ? <><span className="portrait-position">{player.positionCode ?? "—"}</span><strong>{initials(player.name)}</strong></> : <span>{initials(player.name)}</span>}

    </div>
  );
}

function ClubCrest({ small = false, name }: { small?: boolean; name?:string }) {
  const workspace=useClubWorkspace();
  const clubName=name??workspace?.clubName??'Club';
  const badge=name==='Police Tero FC'?policeTeroCrestUrl:workspace?.badgeUrl;
  if(!badge)return <span className={small?'club-mark small':'club-mark'}>{initials(clubName)}</span>;
  return (
    <span className={small ? "club-mark small" : "club-mark"}>
      <Image
        alt={`${clubName} crest`}
        draggable={false}
        height={50}
        loading="eager"
        src={badge}
        unoptimized
        width={44}
      />
    </span>
  );
}

function ClubBadge({ name, compact = false }: { name: string; compact?: boolean }) {
  if (name === "Police Tero FC") return <ClubCrest small name={name} />;
  return <span aria-label={`${name} crest pending`} className={compact ? "opponent-badge compact" : "opponent-badge"}>{initials(name)}</span>;
}

const navItems = [
  { label: "Squad", icon: UsersRound, view: "squad" as AppView },
  { label: "Tactics", icon: LayoutGrid, view: "tactics" as AppView },
  { label: "Opposition Report", icon: ShieldCheck, view: "opposition" as AppView },
  { label: "Matchday", icon: CalendarDays, view: "calendar" as AppView },
];

const viewLabels: Record<AppView, string> = {
  squad: "Squad",
  tactics: "Tactics",
  opposition: "Opposition Report",
  calendar: "Matchday",
  fixtures: "Fixtures",
  competitions: "Competitions",
  players: "Player search",
};

const calendarMonthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const calendarWeekdays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

function fixtureDateParts(fixture: Fixture) {
  const [year, month, day] = fixture.date.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  return { year, month: month - 1, day, weekday };
}

function calendarCells(year: number, month: number) {
  const firstWeekday = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const previousMonthDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => {
    const dateNumber = index - firstWeekday + 1;
    if (dateNumber < 1) return { day: previousMonthDays + dateNumber, current: false, offset: -1 };
    if (dateNumber > daysInMonth) return { day: dateNumber - daysInMonth, current: false, offset: 1 };
    return { day: dateNumber, current: true, offset: 0 };
  });
}

function SelectedFixtureCard({ fixture }: { fixture: Fixture }) {
  const clubName=useClubWorkspace()?.clubName??'Club';
  const selectedParts = fixtureDateParts(fixture);
  const homeTeam = fixture.homeAway === "H" ? clubName : fixture.opponent;
  const awayTeam = fixture.homeAway === "H" ? fixture.opponent : clubName;

  return (
    <section className="selected-fixture" aria-live="polite">
      <div className="selected-fixture-topline"><span>MATCHDAY {fixture.matchday}</span><span>{fixture.competition}</span></div>
      <div className="selected-fixture-teams">
        <div className="selected-team home-team"><ClubBadge name={homeTeam} /><strong>{homeTeam}</strong></div>
        <span className="kickoff"><small>{selectedParts.weekday} {selectedParts.day} {calendarMonthNames[selectedParts.month].slice(0, 3)}</small>{fixture.time}</span>
        <div className="selected-team away-team"><ClubBadge name={awayTeam} /><strong>{awayTeam}</strong></div>
      </div>
      <div className="selected-fixture-meta">
        <a href={`/matches/${encodeURIComponent(fixture.id)}`}>Open Match Centre</a>
        <span><MapPin size={14} />{fixture.venue ?? "Away venue · not yet source-verified"}</span>
        <span><Trophy size={14} />{fixture.competition}</span>
      </div>
    </section>
  );
}

function ScheduleView({ mode, fixtures, fixtureSource,canReadTraining }: { mode: "calendar" | "fixtures"; fixtures: readonly Fixture[]; fixtureSource: FixtureSource;canReadTraining:boolean }) {
  const workspace=useClubWorkspace();
  const clubName=workspace?.clubName??'Club';
  const monthKey=(fixture:Fixture)=>{const p=fixtureDateParts(fixture);return p.year*12+p.month;};
  const firstMonth=fixtures[0]?monthKey(fixtures[0]):new Date().getFullYear()*12+new Date().getMonth();
  const lastMonth=fixtures.length?Math.max(...fixtures.map(monthKey)):firstMonth;
  const [visibleMonth, setVisibleMonth] = useState(firstMonth);
  const [selectedFixtureId, setSelectedFixtureId] = useState(fixtures[0]?.id??'');
  const [fixtureFilter, setFixtureFilter] = useState<"all" | "home" | "away">("all");
  const [fixtureDetailTab, setFixtureDetailTab] = useState<"overview" | "team-sheet" | "events" | "stats">("overview");
  const monthFixtures = fixtures.filter((fixture) => monthKey(fixture) === visibleMonth);
  const selectedFixture = fixtures.find((fixture) => fixture.id === selectedFixtureId) ?? fixtures[0];
  const visibleFixtures = fixtures.filter((fixture) => fixtureFilter === "all" || fixture.homeAway === (fixtureFilter === "home" ? "H" : "A"));
  const fixtureMonths = Array.from(new Set(visibleFixtures.map(monthKey)));
  const cells = calendarCells(Math.floor(visibleMonth/12), visibleMonth%12);

  function selectFixture(fixture: Fixture) {
    setSelectedFixtureId(fixture.id);
    setVisibleMonth(monthKey(fixture));
    setFixtureDetailTab("overview");
  }

  function changeMonth(direction: -1 | 1) {
    const nextMonth = Math.min(lastMonth, Math.max(firstMonth, visibleMonth + direction));
    const firstFixture = fixtures.find((fixture) => monthKey(fixture) === nextMonth);
    setVisibleMonth(nextMonth);
    if (firstFixture) setSelectedFixtureId(firstFixture.id);
  }

  if(!selectedFixture)return <section aria-label={mode==='calendar'?'Team calendar':'Fixture schedule'}><h1>{mode==='calendar'?'Calendar':'Fixtures'}</h1><p>No matches recorded for this club season.</p>{mode==='calendar'&&<TrainingCalendarAgenda enabled={canReadTraining}/>}</section>;
  return (
    <section className={`schedule-single-view ${mode}-page`} aria-label={mode === "calendar" ? "Team calendar" : "Fixture schedule"}>
      {mode==='calendar'&&<><header className="gm-squad-heading"><h1>Calendar</h1></header><TrainingCalendarAgenda enabled={canReadTraining}/></>}
      {mode === "calendar" ? <article className="schedule-panel calendar-panel">
        <div className="calendar-matchday-hero">
          <SelectedFixtureCard fixture={selectedFixture} />
        </div>
        <header className="schedule-panel-header">
          <div><span>TEAM CALENDAR</span><h2>{calendarMonthNames[visibleMonth%12]} {Math.floor(visibleMonth/12)}</h2></div>
          <div className="month-controls">
            <button aria-label="Previous month" disabled={visibleMonth === firstMonth} onClick={() => changeMonth(-1)} type="button"><ArrowLeft size={16} /></button>
            <button aria-label="Next month" disabled={visibleMonth === lastMonth} onClick={() => changeMonth(1)} type="button"><ArrowRight size={16} /></button>
          </div>
        </header>
        <div className="calendar-mobile-agenda" aria-label="Monthly fixture agenda">{monthFixtures.length===0?<p>No recorded fixtures this month.</p>:monthFixtures.map(fixture=><button key={fixture.id} type="button" aria-pressed={fixture.id===selectedFixtureId} aria-label={`Select ${fixture.opponent} fixture`} onClick={()=>selectFixture(fixture)}><time>{fixtureDateParts(fixture).day} {calendarMonthNames[visibleMonth%12].slice(0,3)}</time><span><strong>{fixture.opponent}</strong><small>{fixture.homeAway==='H'?'Home':'Away'} · {fixture.time} · MD {fixture.matchday}</small></span><span aria-hidden="true">›</span></button>)}</div>
        <div className="calendar-weekdays">{calendarWeekdays.map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid">
          {cells.map((cell, index) => {
            const fixture = cell.current ? monthFixtures.find((item) => fixtureDateParts(item).day === cell.day) : undefined;
            const selected = fixture?.id === selectedFixtureId;
            return (
              <div className={`calendar-day${cell.current ? "" : " outside"}${fixture ? " has-fixture" : ""}${selected ? " selected" : ""}`} key={`${cell.offset}-${cell.day}-${index}`}>
                <span className="calendar-date">{cell.day}</span>
                {fixture ? (
                  <button aria-label={`Select ${fixture.opponent} fixture`} className="calendar-fixture" onClick={() => selectFixture(fixture)} type="button">
                    <span>MD {fixture.matchday} · {fixture.homeAway}</span>
                    <span className="calendar-opponent"><ClubBadge compact name={fixture.opponent} /><strong>{fixture.opponent}</strong></span>
                    <small>{fixture.time}</small>
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </article> : <article className="fixtures-workspace">
        <header className="fixtures-page-heading">
          <div>
            <span>FIRST TEAM · {workspace?.seasonLabel??'Season'}</span>
            <h1>Fixtures &amp; Results</h1>
            <p>{selectedFixture.competition} · {fixtures.length} source-verified fixtures</p>
          </div>
          <div className="fixture-filter" role="group" aria-label="Filter fixtures">
            {(["all", "home", "away"] as const).map((filter) => {
              const count = filter === "all" ? fixtures.length : fixtures.filter((fixture) => fixture.homeAway === (filter === "home" ? "H" : "A")).length;
              return <button aria-pressed={fixtureFilter === filter} className={fixtureFilter === filter ? "active" : ""} key={filter} onClick={() => setFixtureFilter(filter)} type="button"><span>{filter.toUpperCase()}</span><strong>{count}</strong></button>;
            })}
          </div>
        </header>

        <div className="fixture-command-grid">
          <section className="fixture-register" aria-label="Fixture register">
            <header className="fixture-register-columns" aria-hidden="true"><span>ROUND / DATE</span><span>FIXTURE</span><span>VENUE</span><span>STATUS</span><span /></header>
            {fixtureMonths.map((month) => {
              const groupedFixtures = visibleFixtures.filter((fixture) => monthKey(fixture) === month);
              if (!groupedFixtures.length) return null;
              return <section className="fixture-register-month" key={month}>
                <header><strong>{calendarMonthNames[month%12]} {Math.floor(month/12)}</strong><span>{groupedFixtures.length} fixtures</span></header>
                {groupedFixtures.map((fixture) => {
                  const parts = fixtureDateParts(fixture);
                  const active = fixture.id === selectedFixtureId;
                  const homeTeam = fixture.homeAway === "H" ? clubName : fixture.opponent;
                  const awayTeam = fixture.homeAway === "H" ? fixture.opponent : clubName;
                  return (
                    <button aria-pressed={active} className={`fixture-register-row${active ? " active" : ""}`} data-fixture-id={fixture.id} key={fixture.id} onClick={(event) => { selectFixture(fixture); if(window.matchMedia('(max-width:800px)').matches)event.currentTarget.closest('.fixture-command-grid')?.querySelector('.match-workspace')?.scrollIntoView({behavior:'smooth',block:'start'}); }} type="button">
                      <span className="fixture-round-date"><small>MD {String(fixture.matchday).padStart(2, "0")}</small><strong>{parts.day} {calendarMonthNames[parts.month].slice(0, 3)}</strong><i>{parts.weekday.toUpperCase()} · {fixture.time}</i></span>
                      <span className="fixture-matchup">
                        <span><strong>{homeTeam}</strong><ClubBadge compact name={homeTeam} /></span>
                        <b>vs</b>
                        <span><ClubBadge compact name={awayTeam} /><strong>{awayTeam}</strong></span>
                      </span>
                      <span className="fixture-venue"><MapPin size={13} /><span>{fixture.venue ?? "Venue pending"}</span></span>
                      <span className="fixture-status"><i /> SCHEDULED</span>
                      <ChevronRight aria-hidden="true" size={17} />
                    </button>
                  );
                })}
              </section>;
            })}
          </section>

          <aside className="match-workspace" aria-label="Selected match workspace">
            <button className="gm-back-fixtures" type="button" onClick={event=>event.currentTarget.closest('.fixture-command-grid')?.querySelector('.fixture-register')?.scrollIntoView({behavior:'smooth',block:'start'})}>← Back to fixture list</button>
            <header className="match-workspace-label"><span>SELECTED FIXTURE</span><strong>MD {String(selectedFixture.matchday).padStart(2, "0")}</strong></header>
            <SelectedFixtureCard fixture={selectedFixture} />
            <nav className="match-data-tabs" aria-label="Selected fixture data">
              {(["overview", "team-sheet", "events", "stats"] as const).map((tab) => <button aria-pressed={fixtureDetailTab === tab} className={fixtureDetailTab === tab ? "active" : ""} key={tab} onClick={() => setFixtureDetailTab(tab)} type="button">{tab === "team-sheet" ? "TEAM SHEET" : tab.toUpperCase()}</button>)}
            </nav>
            {fixtureDetailTab === "overview" ? <div className="match-overview-panel">
              <dl>
                <div><dt>Date</dt><dd>{formatDate(selectedFixture.date)}</dd></div>
                <div><dt>Kick-off</dt><dd>{selectedFixture.time}</dd></div>
                <div><dt>Venue</dt><dd>{selectedFixture.venue ?? "Pending source verification"}</dd></div>
                <div><dt>Competition</dt><dd>{selectedFixture.competition}</dd></div>
              </dl>
              <div className="match-readiness">
                <span><ShieldCheck size={14} /><strong>Schedule</strong><small>VERIFIED</small></span>
                <span><UsersRound size={14} /><strong>Team sheet</strong><small>AWAITING</small></span>
                <span><BarChart3 size={14} /><strong>Match data</strong><small>AWAITING</small></span>
              </div>
            </div> : <div className="future-data-panel">
              {fixtureDetailTab === "team-sheet" ? <UsersRound size={22} /> : fixtureDetailTab === "events" ? <Clock3 size={22} /> : <BarChart3 size={22} />}
              <strong>{fixtureDetailTab === "team-sheet" ? "Team sheet not published" : fixtureDetailTab === "events" ? "Match events not available" : "Match statistics not available"}</strong>
              <span>This panel activates when source-verified {fixtureDetailTab === "team-sheet" ? "line-up and substitute" : fixtureDetailTab === "events" ? "goal, card and substitution" : "team and player performance"} data is loaded.</span>
            </div>}
            <a className="match-source-link" href={fixtureSource.url} rel="noreferrer" target="_blank"><ShieldCheck size={14} /><span>Fixture verified {fixtureSource.verifiedAt}</span><strong>OPEN SOURCE <ArrowUpRight size={14} /></strong></a>
          </aside>
        </div>
      </article>}
    </section>
  );
}

function CompetitionView({ competition, fixtureSource, squad, competitiveMatchesPlayed }: {
  competition: Competition;
  fixtureSource: FixtureSource;
  squad: readonly SquadPlayer[];
  competitiveMatchesPlayed: number;
}) {
  const [leaderMetric, setLeaderMetric] = useState<"goals" | "assists" | "rating">("goals");
  const clubName=useClubWorkspace()?.clubName??'Club';
  const standingTeams = competition.clubNames;
  const leaderRows = [...squad]
    .sort((a, b) => {
      const aValue = leaderMetric === "rating" ? a.averageRating ?? -1 : getStat(a, leaderMetric, competitiveMatchesPlayed) ?? -1;
      const bValue = leaderMetric === "rating" ? b.averageRating ?? -1 : getStat(b, leaderMetric, competitiveMatchesPlayed) ?? -1;
      return bValue - aValue || a.name.localeCompare(b.name);
    })
    .slice(0, 7);
  const teamOfWeekSlots = ["GK", "LB", "CB", "CB", "RB", "CM", "CM", "AM", "LW", "ST", "RW"];

  return (
    <section className="competition-view" aria-label="Competition overview">
      <header className="competition-toolbar">
        <div className="competition-identity">
          <ClubCrest small />
          <div>
            <span className="competition-kicker">ACTIVE COMPETITION</span>
            <h1>{competition.name}</h1>
            <p>{competition.seasonLabel} · {competition.clubNames.length} clubs</p>
          </div>
        </div>
        <div className="competition-season">
          <span>DATA CUT-OFF</span>
          <strong>{fixtureSource.verifiedAt?.toUpperCase() ?? "UNKNOWN"}</strong>
          <small><i /> RECORDED CLUBS</small>
        </div>
      </header>

      <article className="league-table-card" aria-label={`${competition.name} standings`}>
        <header className="league-table-heading">
          <div><span>LEAGUE TABLE</span><h2>{competition.name} standings</h2></div>
          <div className="table-status"><strong>NO VERIFIED STANDINGS</strong><span>Club list only · table order is not a ranking</span></div>
        </header>
        <Table className="competition-table">
          <TableHeader>
            <TableRow>
              <TableHead className="competition-pos">POS</TableHead>
              <TableHead>CLUB</TableHead>
              <TableHead>P</TableHead>
              <TableHead>W</TableHead>
              <TableHead>D</TableHead>
              <TableHead>L</TableHead>
              <TableHead>GF</TableHead>
              <TableHead>GA</TableHead>
              <TableHead>GD</TableHead>
              <TableHead>PTS</TableHead>
              <TableHead className="competition-form-head">FORM</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {standingTeams.map((club) => {
              const isPoliceTero = club === clubName;
              return (
                <TableRow className={isPoliceTero ? "current-club" : ""} key={club}>
                  <TableCell className="competition-pos">—</TableCell>
                  <TableCell>
                    <div className="competition-club-cell">
                      <ClubBadge compact name={club} />
                      <div><strong>{club}</strong>{isPoliceTero ? <small>YOUR CLUB</small> : null}</div>
                    </div>
                  </TableCell>
                  {["P", "W", "D", "L", "GF", "GA", "GD", "PTS"].map((stat) => <TableCell className={stat === "PTS" ? "points-cell" : ""} key={stat}>—</TableCell>)}
                  <TableCell><div className="standings-form" aria-label="No form recorded">{Array.from({ length: 5 }, (_, index) => <i key={index}>—</i>)}</div></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <footer className="league-table-note"><ShieldCheck size={14} /><span>All {competition.clubNames.length} participating clubs are loaded. Standings are not available in this view; unknown statistics are shown as —.</span></footer>
      </article>

      <section className="performance-hub" aria-label="Player performance centre">
        <header className="performance-hub-heading">
          <div><span>PLAYER PERFORMANCE CENTRE</span><h2>Recorded squad performance</h2></div>
          <p><ShieldCheck size={14} /> Statistics activate only after source-verified match data is loaded.</p>
        </header>

        <div className="performance-layout">
          <article className="leaderboard-card">
            <header className="leaderboard-header">
              <div><span>{clubName.toUpperCase()} PLAYER RANKINGS</span><h3>Stat leaders</h3></div>
              <div className="leader-tabs" role="group" aria-label="Choose player ranking">
                {(["goals", "assists", "rating"] as const).map((metric) => (
                  <button aria-pressed={leaderMetric === metric} className={leaderMetric === metric ? "active" : ""} key={metric} onClick={() => setLeaderMetric(metric)} type="button">
                    {metric === "goals" ? "GOALS" : metric === "assists" ? "ASSISTS" : "AVG RATING"}
                  </button>
                ))}
              </div>
            </header>
            <div className="leaderboard-columns" aria-hidden="true"><span>RANK</span><span>PLAYER</span><span>POS</span><span>APPS</span><span>{leaderMetric === "rating" ? "RATING" : leaderMetric.toUpperCase()}</span></div>
            <div className="leaderboard-rows">
              {leaderRows.map((player) => {
                const metricValue = leaderMetric === "rating" ? player.averageRating : getStat(player, leaderMetric, competitiveMatchesPlayed);
                return <div className="leaderboard-row" key={player.id}>
                  <span className="leader-rank">—</span>
                  <span className="leader-player"><PlayerPortrait player={player} /><span><strong>{player.name}</strong><small>{player.nationality}</small></span></span>
                  <span className="leader-position">{player.positionCode ?? "—"}</span>
                  <span>{getStat(player, "appearances", competitiveMatchesPlayed) ?? "—"}</span>
                  <strong className="leader-value">{metricValue ?? "—"}</strong>
                </div>;
              })}
            </div>
            <footer><BarChart3 size={14} /><span>Squad statistics only, not league-wide rankings. — means no recorded value.</span></footer>
          </article>

          <details className="totw-card"><summary>Team of the Week · unavailable</summary>
            <header>
              <div><span>MATCHDAY XI</span><h3>Team of the Week</h3></div>
              <strong><Award size={14} /> 4–3–3</strong>
            </header>
            <div className="totw-pitch" aria-label="Team of the Week awaiting match data">
              <div className="pitch-line pitch-line-top" />
              <div className="pitch-circle" />
              {teamOfWeekSlots.map((position, index) => <span className={`totw-slot slot-${index + 1}`} key={`${position}-${index}`}><i><UserRound size={14} /></i><strong>{position}</strong><small>TBD</small></span>)}
            </div>
            <div className="totw-lock"><Star size={15} /><div><strong>Not available</strong><span>No verified competition-wide selection is recorded.</span></div></div>
          </details>
        </div>

      </section>
    </section>
  );
}

function SortableHead({ label, sortKey, activeKey, direction, onSort, className = "" }: {
  label: string;
  sortKey: SortKey;
  activeKey: SortKey;
  direction: SortDirection;
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = activeKey === sortKey;
  const Icon = active ? (direction === "asc" ? ChevronUp : ChevronDown) : ChevronsUpDown;

  return (
    <TableHead aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"} className={className}>
      <button className="sort-button" onClick={() => onSort(sortKey)} type="button">
        <span>{label}</span>
        <Icon aria-hidden="true" size={13} />
      </button>
    </TableHead>
  );
}

function sortValue(player: SquadPlayer, key: SortKey, competitiveMatchesPlayed: number, cutoff: string): string | number | null {
  switch (key) {
    case "number": return player.shirtNumber;
    case "player": return player.name;
    case "position": return player.positionCode ? positionOrder.indexOf(player.positionCode) : null;
    case "nationality": return player.nationality;
    case "age": return getAge(player.dateOfBirth,cutoff);
    case "height": return player.heightCm;
    case "foot": return player.preferredFoot;
    case "salary": return player.salary ?? null;
    case "contract": return player.contractEnd;
    case "appearances": return getStat(player, "appearances", competitiveMatchesPlayed);
    case "goals": return getStat(player, "goals", competitiveMatchesPlayed);
    case "assists": return getStat(player, "assists", competitiveMatchesPlayed);
    case "rating": return player.averageRating ?? null;
    case "form": return player.recentForm?.filter((item): item is number => item != null).at(-1) ?? null;
  }
}

export type ProjectGmClientProps = {
  initialSurface?: "list" | "depth";
  canReadTraining?: boolean;
  canWriteSquadDepth: boolean;
  squad: readonly SquadPlayer[];
  squadDepth: SquadDepth;
  squadSeason: SquadSeason;
  fixtures: readonly Fixture[];
  fixtureSource: FixtureSource;
  competition: Competition | null;
  /** Demo mode: every club, including the main club, renders from the public dataset. */
  publicOnly?: boolean;
};

export default function ProjectGmClient(props:ProjectGmClientProps){
 const context=usePublicFootballContext();
 if(props.initialSurface==='depth'||!context)return <ProjectGmContent {...props}/>;
 if(!context.ready)return <p role="status">Loading club…</p>;
 if(context.selection.error)return <PublicContextUnavailable/>;
 return <ProjectGmContent key={context.selection.key} {...props} viewingClub={context.selection.club!.name} viewingSeason={context.selection.season}/>;
}

function ProjectGmContent({ initialSurface="list", canReadTraining=false, canWriteSquadDepth, competition, squad, squadDepth, squadSeason, fixtures, fixtureSource,viewingClub,viewingSeason,publicOnly=false }: ProjectGmClientProps&{viewingClub?:string;viewingSeason?:string}) {
  const workspace=useClubWorkspace();
  const clubName=viewingClub??workspace?.clubName??'Club';
  const seasonLabel=viewingSeason??squadSeason.label;
  const publicSquad=Boolean(viewingClub&&(publicOnly||viewingClub!==workspace?.clubName||seasonLabel!==workspace?.seasonLabel));
  const [activeView, setActiveView] = useState<AppView>("squad");
  const [squadSurface, setSquadSurface] = useState<"list" | "depth">(initialSurface);
  const [squadZoom,setSquadZoom]=useState(1);
  const [profileZoom,setProfileZoom]=useState(1);
  const [profileAutoFit,setProfileAutoFit]=useState(true);
  const profileViewport=useRef<HTMLDivElement>(null);
  function fitProfile(){
    const viewport=profileViewport.current,canvas=viewport?.firstElementChild as HTMLElement|null;
    if(!viewport||!canvas)return;
    // Fit is a fluid layout at readable size, not shrink-to-height.
    // Only narrow screens scale the same desktop composition down.
    setProfileZoom(Math.min(1,viewport.clientWidth/800));
  }
  const [sortKey, setSortKey] = useState<SortKey>("number");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [selectedPlayer, setSelectedPlayer] = useState<SquadPlayer | null>(null);
  useEffect(()=>{
    if(!selectedPlayer||!profileAutoFit)return;
    const viewport=profileViewport.current;
    if(!viewport)return;
    let frame=0;
    const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(fitProfile);};
    const observer=new ResizeObserver(update);
    observer.observe(viewport);
    if(viewport.firstElementChild)observer.observe(viewport.firstElementChild);
    window.addEventListener('resize',update);
    window.visualViewport?.addEventListener('resize',update);
    update();
    return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',update);window.visualViewport?.removeEventListener('resize',update);};
  },[selectedPlayer,profileAutoFit]);
  const [isDraggingTable, setIsDraggingTable] = useState(false);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({ active: false, moved: false, startX: 0, startScrollLeft: 0 });
  const suppressPlayerClickRef = useRef(false);

  const readLocation = useCallback(() => {
    const [viewPart, playerId] = window.location.hash.replace(/^#/, "").split("/");
    const nextView = Object.hasOwn(viewLabels,viewPart) ? viewPart as AppView : "squad";
    setActiveView(nextView);
    setSquadSurface(window.location.pathname==="/squad-planner" || viewPart==="squad-planner" || viewPart==="squad-depth" ? "depth" : initialSurface);
    setSelectedPlayer(!publicSquad&&nextView === "squad" && playerId ? squad.find((player) => player.id === playerId) ?? null : null);
  }, [squad,initialSurface,publicSquad]);

  function getTableScroller() {
    return tableScrollRef.current?.querySelector<HTMLDivElement>("[data-slot='table-container']") ?? null;
  }

  const visiblePlayers=squad;
  const sortedPlayers = useMemo(() => [...squad].sort((a, b) => {
    const aValue = sortValue(a, sortKey, squadSeason.competitiveMatchesPlayed,squadSeason.cutoff);
    const bValue = sortValue(b, sortKey, squadSeason.competitiveMatchesPlayed,squadSeason.cutoff);
    if (aValue == null && bValue == null) return a.name.localeCompare(b.name);
    if (aValue == null) return 1;
    if (bValue == null) return -1;
    const comparison = typeof aValue === "number" && typeof bValue === "number"
      ? aValue - bValue
      : String(aValue).localeCompare(String(bValue));
    return (sortDirection === "asc" ? comparison : -comparison) || a.name.localeCompare(b.name);
  }), [sortDirection, sortKey, squad, squadSeason.competitiveMatchesPlayed,squadSeason.cutoff]);

  useEffect(() => {
    // The bare address opens Home ("what you need to know today"); in-app links always carry a #view (25 Oct). A link
    // that only carries click-tracking parameters (fbclid from a Facebook post, utm_*) counts as bare (29 Nov).
    if (!window.location.hash && window.location.pathname === "/" && !withoutTracking(window.location.search)) { try { sessionStorage.setItem("gm-trail-replaced", "1"); } catch {} window.location.replace("/home"); return; }
    if (!window.location.hash) window.history.replaceState(null, "", "#squad");
    queueMicrotask(readLocation);
    window.addEventListener("popstate", readLocation);
    window.addEventListener("hashchange", readLocation);
    return () => {
      window.removeEventListener("popstate", readLocation);
      window.removeEventListener("hashchange", readLocation);
    };
  }, [readLocation]);

  // The page title is set by the workspace shell (club-workspace.tsx), in the viewer's language.

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDirection("asc");
  }


  function startTableDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button, a, [role='slider']")) return;

    const table = getTableScroller();
    if (!table) return;
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startScrollLeft: table.scrollLeft,
    };
  }

  function moveTableDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const distance = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(distance) < 5) return;

    if (!drag.moved) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    drag.moved = true;
    setIsDraggingTable(true);
    event.preventDefault();
    const table = getTableScroller();
    if (table) table.scrollLeft = drag.startScrollLeft - distance;
  }

  function finishTableDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (drag.moved) {
      suppressPlayerClickRef.current = true;
      window.setTimeout(() => { suppressPlayerClickRef.current = false; }, 0);
    }

    dragStateRef.current.active = false;
    setIsDraggingTable(false);
  }

  function openPlayer(player: SquadPlayer) {
    if (suppressPlayerClickRef.current) return;
    setSelectedPlayer(player);
    window.history.pushState(null, "", `#squad/${player.id}`);
    window.dispatchEvent(new Event('hashchange'));
  }

  function changeView(view: AppView) {
    setSelectedPlayer(null);
    setActiveView(view);
    window.history.pushState(null, "", `#${view}`);
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }

  function closePlayer() {
    setSelectedPlayer(null);
    window.history.replaceState(null, "", "#squad");
    window.dispatchEvent(new Event('hashchange'));
  }

  return (
    <div className="app-shell">
      {!workspace && <aside className="sidebar">
        <div className="brand-lockup">
          <ClubCrest />
          <div><p>PROJECT GM</p><strong>{clubName.toUpperCase()}</strong></div>
        </div>
        <nav aria-label="Primary navigation">
          <p className="nav-label">FOOTBALL OPERATIONS</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.view === activeView;
            return (
              <button className={active ? "nav-item active" : "nav-item"} disabled={!item.view} key={item.label} onClick={() => item.view && changeView(item.view)} type="button">
                <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.view ? <ChevronRight size={15} /> : <small>Next</small>}
              </button>
            );
          })}
        </nav>
      </aside>}

      <section className="workspace">
        {!workspace && <><header className="mobile-header">
          <div className="mobile-brand"><ClubCrest small /><strong>PROJECT GM</strong></div>
        </header>

        <div className="mobile-nav" role="navigation" aria-label="Mobile navigation">
          {navItems.map((item) => <button className={item.view === activeView ? "active" : ""} disabled={!item.view} key={item.label} onClick={() => item.view && changeView(item.view)} type="button">{item.label}</button>)}
        </div></>}

        <div className="workspace-body" hidden={Boolean(selectedPlayer)}>
          {activeView === "squad" && publicSquad ? <PublicSquad club={clubName} season={seasonLabel}/> : activeView === "squad" ? <>
            {squadSurface === "list" && <header className="squad-page-heading"><h1>Squad</h1><p><span>{squadSeason.label}</span><span aria-hidden="true">·</span><span>{competition?.name??'League not recorded'}</span></p><div className="squad-zoom" role="group" aria-label="Table zoom"><button aria-label="Zoom out table" disabled={squadZoom<=.2} onClick={()=>setSquadZoom(z=>Math.max(.2,z-.1))}>−</button><button aria-label="Reset table zoom" onClick={()=>setSquadZoom(1)}>{Math.round(squadZoom*100)}%</button><button aria-label="Zoom in table" disabled={squadZoom>=1.5} onClick={()=>setSquadZoom(z=>Math.min(1.5,z+.1))}>+</button><button onClick={()=>{const host=tableScrollRef.current,table=host?.querySelector('table');if(host&&table)setSquadZoom(Math.max(.2,Math.min(1,host.clientWidth/(table.getBoundingClientRect().width/squadZoom))));}}>Fit</button></div></header>}
            {squadSurface === "depth" ? (
              <SquadPlanner
                canWrite={canWriteSquadDepth}
                depth={squadDepth}
                playerContext={Object.fromEntries(squad.map(player => [player.id, {age:getAge(player.dateOfBirth,squadSeason.cutoff),preferredFoot:player.preferredFoot,appearances:player.appearances,goals:player.goals,assists:player.assists}]))}
                onOpenPlayer={(playerId) => {
                  const player = squad.find((item) => item.id === playerId);
                  if (player) openPlayer(player);
                }}
              />
            ) : <>
            <section className="data-panel squad-review squad-show-all" aria-label="First team squad table">
            <ul className="gm-squad-mobile" aria-label="Squad players">
              {sortedPlayers.filter(player=>visiblePlayers.includes(player)).map(player=><li key={player.id}><button onClick={()=>openPlayer(player)} aria-label={'Open '+player.name+' profile'}><span className="gm-mobile-number">{player.shirtNumber??'—'}</span><PlayerPortrait player={player}/><span className="gm-mobile-identity"><strong>{player.name}</strong><small><span className="position-chip" data-position-group={positionGroup(player.positionCode)}>{player.positionCode??'Unknown'}</span> · Age {getAge(player.dateOfBirth,squadSeason.cutoff)??'—'}</small></span><ChevronRight size={18}/></button></li>)}
              {!visiblePlayers.length&&<li>No players recorded for this squad.</li>}
            </ul>


            <div
              className={isDraggingTable ? "table-scroll is-dragging" : "table-scroll"}
              onPointerCancel={finishTableDrag}
              onPointerDown={startTableDrag}
              onPointerMove={moveTableDrag}
              onPointerUp={finishTableDrag}
              role="region"
              aria-label="Squad columns"
              tabIndex={0}
              onKeyDown={event=>{if(event.target===event.currentTarget&&["ArrowLeft","ArrowRight"].includes(event.key)){event.preventDefault();getTableScroller()?.scrollBy({left:event.key==="ArrowRight"?120:-120});}}}
              ref={tableScrollRef}
            >
              <Table className="squad-table" style={{zoom:squadZoom}}>
                <TableHeader>
                  <TableRow>
                    <SortableHead label="NO." sortKey="number" activeKey={sortKey} direction={sortDirection} onSort={handleSort} className="number-col sticky-number" />
                    <SortableHead label="PLAYER" sortKey="player" activeKey={sortKey} direction={sortDirection} onSort={handleSort} className="sticky-player" />
                    <SortableHead label="POSITION" sortKey="position" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="NATIONALITY" sortKey="nationality" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="AGE" sortKey="age" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="HEIGHT" sortKey="height" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="FOOT" sortKey="foot" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="CONTRACT EXPIRES" sortKey="contract" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="APPS" sortKey="appearances" activeKey={sortKey} direction={sortDirection} onSort={handleSort}/><SortableHead label="GOALS" sortKey="goals" activeKey={sortKey} direction={sortDirection} onSort={handleSort}/><SortableHead label="ASSISTS" sortKey="assists" activeKey={sortKey} direction={sortDirection} onSort={handleSort}/><SortableHead label="AVG RATING" sortKey="rating" activeKey={sortKey} direction={sortDirection} onSort={handleSort}/><TableHead aria-label="Open details" className="open-col" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiblePlayers.length===0&&<TableRow><TableCell colSpan={13}>No players recorded for this squad.</TableCell></TableRow>}
                  {sortedPlayers.filter(player=>visiblePlayers.includes(player)).map((player) => {
                    return (
                      <TableRow className="player-row" key={player.id} onClick={() => openPlayer(player)} onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openPlayer(player); }
                      }} tabIndex={0}>
                        <TableCell className="shirt-number sticky-number">{player.shirtNumber ?? "—"}</TableCell>
                        <TableCell className="sticky-player"><div className="player-cell"><PlayerPortrait player={player} /><div><strong>{player.name}</strong></div></div></TableCell>
                        <TableCell><span data-position-group={positionGroup(player.positionCode)} className={player.positionCode ? "position-chip" : "position-chip unknown"}>{player.positionCode ?? "—"}</span></TableCell>
                        <TableCell>{player.nationality || "—"}</TableCell>
                        <TableCell>{getAge(player.dateOfBirth,squadSeason.cutoff) ?? "—"}</TableCell>
                        <TableCell>{player.heightCm ? `${player.heightCm} cm` : "—"}</TableCell>
                        <TableCell>{player.preferredFoot || "—"}</TableCell>
                        <TableCell>{player.contractEnd ? formatDate(player.contractEnd) : <span className="unknown-value">—</span>}</TableCell>
                        <TableCell>{getStat(player,"appearances",squadSeason.competitiveMatchesPlayed)??'—'}</TableCell><TableCell>{getStat(player,"goals",squadSeason.competitiveMatchesPlayed)??'—'}</TableCell><TableCell>{getStat(player,"assists",squadSeason.competitiveMatchesPlayed)??'—'}</TableCell><TableCell>{player.averageRating?.toFixed(2)??'—'}</TableCell><TableCell><ChevronRight className="row-arrow" size={17} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            </section>

            </>}
          </> : activeView === "tactics" ? <PresentationTactics squad={squad} /> : activeView === "opposition" ? <OppositionReport key={clubName+':'+seasonLabel} mainClub={clubName} season={seasonLabel}/> : activeView === "players" ? <PlayerSearch key={seasonLabel} club={clubName} season={seasonLabel}/> : <MatchdayHub key={activeView+':'+clubName+':'+seasonLabel} mode={activeView} clubName={clubName} season={seasonLabel}/>}
        </div>
      </section>

      {selectedPlayer && <section className="player-dossier" aria-label="Player profile">
        <WorkspaceTopControls><div className="profile-navigation"><button className="dossier-back" aria-label="Back to Squad" onClick={closePlayer}><ArrowLeft size={16}/> Back</button><div className="squad-zoom" role="group" aria-label="Profile zoom"><button aria-label="Zoom out profile" disabled={profileZoom<=.1} onClick={()=>{setProfileAutoFit(false);setProfileZoom(z=>Math.max(.1,z-.1));}}>−</button><button aria-label="Reset profile zoom" onClick={()=>{setProfileAutoFit(false);setProfileZoom(1);}}>{Math.round(profileZoom*100)}%</button><button aria-label="Zoom in profile" disabled={profileZoom>=1.5} onClick={()=>{setProfileAutoFit(false);setProfileZoom(z=>Math.min(1.5,z+.1));}}>+</button><button aria-pressed={profileAutoFit} title="Fit entire profile to screen; automatically follows window size" onClick={()=>{setProfileAutoFit(true);fitProfile();}}>Fit</button></div></div></WorkspaceTopControls>
        <div className="profile-viewport" ref={profileViewport}><div className="profile-canvas" data-fit={profileAutoFit} style={{zoom:profileZoom}}>
        <header className="dossier-header">
          <PlayerPortrait player={selectedPlayer} large />
          <div><p>{clubName} · {squadSeason.label} · #{selectedPlayer.shirtNumber??"—"}</p><h1>{selectedPlayer.name}</h1><p>{selectedPlayer.positionCode??"Unknown position"} · {selectedPlayer.nationality||"Unknown nationality"} · {getAge(selectedPlayer.dateOfBirth,squadSeason.cutoff)??"—"} years</p></div>
          {viewingClub===undefined&&<details className="dossier-actions"><summary>Player actions</summary><div className="profile-action-menu"><a href={"/scouting?player="+encodeURIComponent(selectedPlayer.id)}>Scouting / Recruitment</a><a href={"/training?player="+encodeURIComponent(selectedPlayer.id)}>Training participation</a></div></details>}
        </header>
        <div className="profile-overview-label">PLAYER OVERVIEW <span>{competition?.name??'Competition not recorded'} · {squadSeason.label}</span></div>
        <section className="dossier-season"><h2>Current season · {squadSeason.label}</h2><dl>
          <div><dt>Appearances</dt><dd>{getStat(selectedPlayer,"appearances",squadSeason.competitiveMatchesPlayed)??"—"}</dd></div>
          <div><dt>Goals</dt><dd>{getStat(selectedPlayer,"goals",squadSeason.competitiveMatchesPlayed)??"—"}</dd></div>
          <div><dt>Assists</dt><dd>{getStat(selectedPlayer,"assists",squadSeason.competitiveMatchesPlayed)??"—"}</dd></div>
          <div><dt>Average rating</dt><dd>{selectedPlayer.averageRating?.toFixed(2)??"—"}</dd></div>
        </dl><p>As of {squadSeason.cutoff}. Unavailable statistics remain —.</p></section>
        <PlayerMatchHistory playerId={selectedPlayer.id}/>
        <section className="dossier-positions"><h2>Playing positions</h2><div>{[...new Set([selectedPlayer.positionCode,...squadDepth.groups.filter(g=>g.players.some(p=>p.playerId===selectedPlayer.id)).map(g=>g.positionCode)].filter((p):p is string=>Boolean(p)))].map(code=><span className="position-chip" data-position-group={positionGroup(code)} key={code}>{code}{code===selectedPlayer.positionCode&&<small>Primary</small>}</span>)}</div><p>{selectedPlayer.positionCode?'Recorded positions only. Additional positions are not assumed from your tactical plan.':'Position not recorded. Tactical assignments do not establish a factual playing position.'}</p></section>
        <div className="dossier-grid"><section><h2>Personal details</h2>
          <ValueLine label="Position" value={selectedPlayer.positionCode??"Unknown"} />
          <ValueLine label="Nationality" value={[selectedPlayer.nationality,selectedPlayer.secondNationality].filter(Boolean).join(" / ")||"Unknown"} />
          <ValueLine label="Date of birth" value={formatDate(selectedPlayer.dateOfBirth)} />
          <ValueLine label="Height" value={selectedPlayer.heightCm?selectedPlayer.heightCm+" cm":"Unknown"} />
          <ValueLine label="Preferred foot" value={selectedPlayer.preferredFoot||"Unknown"} />
        </section><section><h2>Squad & contract</h2>
          <ValueLine label="Shirt number" value={String(selectedPlayer.shirtNumber??"Unknown")} />
          <ValueLine label="Joined" value={formatDate(selectedPlayer.joinDate)} />
          <ValueLine label="Contract expires" value={formatDate(selectedPlayer.contractEnd)} status={selectedPlayer.contractDataStatus} />
          <ValueLine label="Loan status" value={selectedPlayer.loanStatus||"Unknown"} />
        </section></div>
        <details className="dossier-sources"><summary>Data sources · Season reference date {squadSeason.cutoff}</summary><p>Squad: {selectedPlayer.squadSourceName??"Unknown"} {selectedPlayer.squadSourceUrl&&<a href={selectedPlayer.squadSourceUrl} target="_blank" rel="noreferrer">View source</a>}</p><p>Contract: {selectedPlayer.contractSourceName??"Unknown"} {selectedPlayer.contractSourceUrl&&<a href={selectedPlayer.contractSourceUrl} target="_blank" rel="noreferrer">View source</a>}</p></details>
        </div></div>
      </section>}
    </div>
  );
}
