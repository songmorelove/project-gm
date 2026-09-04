import type { Competition, Fixture, FixtureSource, Match } from "@/application/contracts";

export type { Fixture } from "@/application/contracts";

export const fixtureSource: FixtureSource = {
  label: "Thai League — 2026/27 fixture announcement",
  url: "https://thaileague.co.th/v1/news-index/%E0%B9%80%E0%B8%9B%E0%B8%94%E0%B8%AB%E0%B8%A7%E0%B9%80%E0%B8%94%E0%B8%AD%E0%B8%94-%E0%B9%80%E0%B8%A1%E0%B8%AD%E0%B8%87%E0%B8%97%E0%B8%AD%E0%B8%87-%E0%B8%9A%E0%B8%81-%E0%B8%AD%E0%B8%95%E0%B8%A3%E0%B8%94%E0%B8%95%E0%B8%96-%E0%B8%A8%E0%B8%81%E0%B8%9A%E0%B8%A7%E0%B8%B2%E0%B8%A2%E0%B8%94-%E0%B8%8B%E0%B8%A5%E0%B9%84%E0%B8%9F%E0%B8%A7-%E0%B8%A5%E0%B8%81%E0%B8%AA%E0%B8%AD%E0%B8%87-202627-%E0%B8%99%E0%B8%84%E0%B8%A3%E0%B8%9B%E0%B8%90%E0%B8%A1-%E0%B8%9B%E0%B8%B0%E0%B8%97%E0%B8%B0-%E0%B9%82%E0%B8%84%E0%B8%A3%E0%B8%B2%E0%B8%8A-%E0%B8%9E%E0%B8%A5%E0%B8%87%E0%B8%81%E0%B8%B2%E0%B8%8D%E0%B8%88%E0%B8%99-%E0%B8%A5%E0%B8%AD%E0%B8%87%E0%B9%83%E0%B8%95%E0%B8%A7%E0%B8%94%E0%B8%84%E0%B8%A1-%E0%B8%9E%E0%B8%97-%E0%B8%AA%E0%B8%95%E0%B8%A5-%E0%B8%9A%E0%B8%81%E0%B9%81%E0%B8%A1%E0%B8%95%E0%B8%8A%E0%B8%A7%E0%B8%84%E0%B9%81%E0%B8%A3%E0%B8%81/",
  verifiedAt: "27 Aug 2026",
};

export const fixtures: Fixture[] = [
  { id: "md01", matchday: 1, date: "2026-09-06", time: "18:00", opponent: "Muang Loei United", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md02", matchday: 2, date: "2026-09-11", time: "19:00", opponent: "Pattaya United", homeAway: "A", venue: null, competition: "Thai League 2" },
  { id: "md03", matchday: 3, date: "2026-09-15", time: "18:30", opponent: "Songkhla FC", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md04", matchday: 4, date: "2026-09-19", time: "18:00", opponent: "Khon Kaen United", homeAway: "A", venue: null, competition: "Thai League 2" },
  { id: "md05", matchday: 5, date: "2026-10-10", time: "18:30", opponent: "Nakhon Ratchasima Mazda FC", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md06", matchday: 6, date: "2026-10-13", time: "18:30", opponent: "Kanchanaburi Power FC", homeAway: "A", venue: null, competition: "Thai League 2" },
  { id: "md07", matchday: 7, date: "2026-10-17", time: "19:00", opponent: "Kasetsart FC", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md08", matchday: 8, date: "2026-10-26", time: "19:00", opponent: "Muangthong United", homeAway: "A", venue: null, competition: "Thai League 2" },
  { id: "md09", matchday: 9, date: "2026-11-01", time: "18:00", opponent: "Nongbua Pitchaya FC", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md10", matchday: 10, date: "2026-11-07", time: "18:30", opponent: "Uttaradit FC", homeAway: "A", venue: null, competition: "Thai League 2" },
  { id: "md11", matchday: 11, date: "2026-11-20", time: "19:00", opponent: "Chanthaburi FC", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md12", matchday: 12, date: "2026-11-25", time: "18:30", opponent: "PT Satun FC", homeAway: "A", venue: null, competition: "Thai League 2" },
  { id: "md13", matchday: 13, date: "2026-11-28", time: "19:00", opponent: "Nakhon Pathom United", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md14", matchday: 14, date: "2026-12-05", time: "18:30", opponent: "Mahasarakham SBT FC", homeAway: "A", venue: null, competition: "Thai League 2" },
  { id: "md15", matchday: 15, date: "2026-12-14", time: "19:00", opponent: "Chiangmai United", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md16", matchday: 16, date: "2026-12-20", time: "18:00", opponent: "Phrae United", homeAway: "H", venue: "NT Stadium", competition: "Thai League 2" },
  { id: "md17", matchday: 17, date: "2026-12-25", time: "19:00", opponent: "Chainat Hornbill", homeAway: "A", venue: null, competition: "Thai League 2" },
];

export const competition: Competition = {
  id: "CMP_ENG008_001",
  name: "Thai League 2",
  seasonId: "CPS_ENG008_001",
  seasonLabel: "2026/27",
  clubNames: ["Police Tero FC", ...fixtures.map((fixture) => fixture.opponent)]
    .filter((club, index, clubs) => clubs.indexOf(club) === index)
    .sort((a, b) => a === "Police Tero FC" ? -1 : b === "Police Tero FC" ? 1 : a.localeCompare(b)),
};

export const matches: Match[] = fixtures.map((fixture, index) => ({
  id: `MCH_ENG008_${String(index + 1).padStart(3, "0")}`,
  fixture,
  status: "Scheduled",
  homeClubName: fixture.homeAway === "H" ? "Police Tero FC" : fixture.opponent,
  awayClubName: fixture.homeAway === "H" ? fixture.opponent : "Police Tero FC",
  homeScore: null,
  awayScore: null,
}));
