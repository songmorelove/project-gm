"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  CircleHelp,
  Database,
  FileClock,
  Footprints,
  LayoutGrid,
  ListFilter,
  Search,
  ShieldCheck,
  Shirt,
  UsersRound,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataStatus, SquadPlayer, squad } from "./squad-data";

const positionOrder = ["GK", "RB", "CB", "LB", "DM", "CM", "AM", "RW", "LW", "ST"];

function getAge(dateOfBirth: string | null) {
  if (!dateOfBirth) return null;
  const today = new Date("2026-08-27T00:00:00+07:00");
  const dob = new Date(`${dateOfBirth}T00:00:00+07:00`);
  let age = today.getFullYear() - dob.getFullYear();
  const month = today.getMonth() - dob.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < dob.getDate())) age -= 1;
  return age;
}

function formatDate(date: string | null) {
  if (!date) return "Unknown";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00+07:00`));
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function StatusBadge({ status, compact = false }: { status: DataStatus; compact?: boolean }) {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <span className="status-dot" />
      {compact ? status.slice(0, 3).toUpperCase() : status}
    </span>
  );
}

function ValueLine({
  label,
  value,
  status,
}: {
  label: string;
  value: string;
  status?: DataStatus;
}) {
  return (
    <div className="detail-line">
      <span>{label}</span>
      <strong>{value}</strong>
      {status ? <StatusBadge status={status} compact /> : null}
    </div>
  );
}

const navItems = [
  { label: "Squad", icon: UsersRound, active: true },
  { label: "Player profile", icon: Shirt, active: false },
  { label: "Squad depth", icon: LayoutGrid, active: false },
  { label: "Contracts", icon: FileClock, active: false },
  { label: "Overview", icon: Database, active: false },
];

export default function Home() {
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("all");
  const [verification, setVerification] = useState("all");
  const [sort, setSort] = useState("number");
  const [selectedPlayer, setSelectedPlayer] = useState<SquadPlayer | null>(null);

  const metrics = useMemo(
    () => ({
      total: squad.length,
      verified: squad.filter((player) => player.squadDataStatus === "Verified").length,
      publicOnly: squad.filter((player) => player.squadDataStatus === "Public").length,
      shirtNumbers: squad.filter((player) => player.shirtNumber !== null).length,
      mappedPositions: squad.filter((player) => player.positionCode !== null).length,
    }),
    [],
  );

  const filteredPlayers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return [...squad]
      .filter((player) => {
        const matchesQuery =
          !normalizedQuery ||
          player.name.toLowerCase().includes(normalizedQuery) ||
          player.id.toLowerCase().includes(normalizedQuery) ||
          player.aliases.some((alias) => alias.toLowerCase().includes(normalizedQuery));
        const matchesPosition = position === "all" || player.positionCode === position;
        const matchesVerification =
          verification === "all" || player.squadDataStatus === verification;
        return matchesQuery && matchesPosition && matchesVerification;
      })
      .sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name);
        if (sort === "position") {
          const aIndex = a.positionCode ? positionOrder.indexOf(a.positionCode) : 99;
          const bIndex = b.positionCode ? positionOrder.indexOf(b.positionCode) : 99;
          return aIndex - bIndex || a.name.localeCompare(b.name);
        }
        return (a.shirtNumber ?? 999) - (b.shirtNumber ?? 999) || a.name.localeCompare(b.name);
      });
  }, [position, query, sort, verification]);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="club-mark" aria-hidden="true"><span>PT</span></div>
          <div>
            <p>PROJECT GM</p>
            <strong>POLICE TERO FC</strong>
          </div>
        </div>

        <div className="season-block">
          <span>ACTIVE SEASON</span>
          <strong>2026 / 27</strong>
          <small>Thai League 2</small>
        </div>

        <nav aria-label="Primary navigation">
          <p className="nav-label">FOOTBALL OPERATIONS</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                className={item.active ? "nav-item active" : "nav-item"}
                disabled={!item.active}
                key={item.label}
                type="button"
              >
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                {!item.active ? <small>Next</small> : <ChevronRight size={15} />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-note">
          <ShieldCheck size={17} />
          <div>
            <strong>Public-data prototype</strong>
            <span>Built for portfolio demonstration. No internal club data.</span>
          </div>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <div className="club-mark small"><span>PT</span></div>
            <strong>PROJECT GM</strong>
          </div>
          <div className="breadcrumb">
            <span>Football Operations</span>
            <ChevronRight size={14} />
            <strong>Squad</strong>
          </div>
          <div className="topbar-meta">
            <span className="live-indicator"><i /> DATASET V3</span>
            <span>Updated 26 Aug 2026</span>
          </div>
        </header>

        <div className="mobile-nav" role="navigation" aria-label="Mobile navigation">
          {navItems.map((item) => (
            <button className={item.active ? "active" : ""} disabled={!item.active} key={item.label}>
              {item.label}
            </button>
          ))}
        </div>

        <div className="workspace-body">
          <section className="page-heading">
            <div>
              <p className="eyebrow">SQUAD MANAGEMENT / 2026–27</p>
              <h1>First Team Squad</h1>
              <p>
                A source-traceable view of the current Police Tero squad. Facts only—no
                selection hierarchy or player ratings.
              </p>
            </div>
            <div className="status-legend" aria-label="Data status legend">
              <span>DATA STATUS</span>
              <StatusBadge status="Verified" />
              <StatusBadge status="Public" />
              <StatusBadge status="Unknown" />
            </div>
          </section>

          <section className="metric-strip" aria-label="Squad summary">
            <article className="metric primary">
              <UsersRound />
              <div><span>Current squad</span><strong>{metrics.total}</strong></div>
            </article>
            <article className="metric">
              <ShieldCheck />
              <div><span>Club confirmed</span><strong>{metrics.verified}</strong></div>
              <small>{Math.round((metrics.verified / metrics.total) * 100)}%</small>
            </article>
            <article className="metric">
              <CircleHelp />
              <div><span>Public only</span><strong>{metrics.publicOnly}</strong></div>
            </article>
            <article className="metric">
              <Shirt />
              <div><span>Shirt numbers</span><strong>{metrics.shirtNumbers}/{metrics.total}</strong></div>
            </article>
            <article className="metric">
              <Footprints />
              <div><span>Positions mapped</span><strong>{metrics.mappedPositions}/{metrics.total}</strong></div>
            </article>
          </section>

          <section className="data-panel">
            <div className="panel-toolbar">
              <div className="search-box">
                <Search size={17} />
                <Input
                  aria-label="Search players"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search player, alias or ID"
                  value={query}
                />
              </div>

              <div className="filters">
                <ListFilter size={16} />
                <Select value={position} onValueChange={setPosition}>
                  <SelectTrigger aria-label="Filter by position">
                    <SelectValue placeholder="All positions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All positions</SelectItem>
                    {positionOrder.map((code) => (
                      <SelectItem value={code} key={code}>{code}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={verification} onValueChange={setVerification}>
                  <SelectTrigger aria-label="Filter by verification status">
                    <SelectValue placeholder="All data status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All data status</SelectItem>
                    <SelectItem value="Verified">Verified</SelectItem>
                    <SelectItem value="Public">Public</SelectItem>
                    <SelectItem value="Unknown">Unknown</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={sort} onValueChange={setSort}>
                  <SelectTrigger aria-label="Sort squad">
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="number">Sort: Shirt number</SelectItem>
                    <SelectItem value="name">Sort: Player name</SelectItem>
                    <SelectItem value="position">Sort: Position</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="table-meta">
              <span><strong>{filteredPlayers.length}</strong> players shown</span>
              <span>Click a row to inspect source lineage</span>
            </div>

            <Table className="squad-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="number-col">NO.</TableHead>
                  <TableHead>PLAYER</TableHead>
                  <TableHead>POSITION</TableHead>
                  <TableHead>NATIONALITY</TableHead>
                  <TableHead>AGE</TableHead>
                  <TableHead>HEIGHT</TableHead>
                  <TableHead>FOOT</TableHead>
                  <TableHead>SQUAD SOURCE</TableHead>
                  <TableHead>REGISTRATION</TableHead>
                  <TableHead aria-label="Open details" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPlayers.map((player) => (
                  <TableRow
                    className="player-row"
                    key={player.id}
                    onClick={() => setSelectedPlayer(player)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedPlayer(player);
                      }
                    }}
                    tabIndex={0}
                  >
                    <TableCell className="shirt-number">{player.shirtNumber ?? "—"}</TableCell>
                    <TableCell>
                      <div className="player-cell">
                        <div className="avatar">{initials(player.name)}</div>
                        <div>
                          <strong>{player.name}</strong>
                          <span>{player.id}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className={player.positionCode ? "position-chip" : "position-chip unknown"}>
                        {player.positionCode ?? "UNMAPPED"}
                      </span>
                    </TableCell>
                    <TableCell>{player.nationality}</TableCell>
                    <TableCell>
                      {getAge(player.dateOfBirth) ?? <span className="unknown-value">Unknown</span>}
                    </TableCell>
                    <TableCell>
                      {player.heightCm ? `${player.heightCm} cm` : <span className="unknown-value">Unknown</span>}
                    </TableCell>
                    <TableCell>{player.preferredFoot}</TableCell>
                    <TableCell><StatusBadge status={player.squadDataStatus} /></TableCell>
                    <TableCell><span className="unknown-value">{player.registrationStatus}</span></TableCell>
                    <TableCell><ChevronRight className="row-arrow" size={17} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {filteredPlayers.length === 0 ? (
              <div className="empty-state">
                <Search size={22} />
                <strong>No matching players</strong>
                <span>Adjust the search or filters to show squad records.</span>
              </div>
            ) : null}
          </section>

          <footer className="data-disclaimer">
            <Database size={15} />
            <span>
              Prototype based on public sources. Verified means a direct club or competition
              source supports the displayed field; it does not imply official league registration.
            </span>
          </footer>
        </div>
      </section>

      <Sheet open={Boolean(selectedPlayer)} onOpenChange={(open) => !open && setSelectedPlayer(null)}>
        <SheetContent className="record-sheet">
          {selectedPlayer ? (
            <>
              <SheetHeader className="record-header">
                <div className="record-kicker">
                  <span>SQUAD RECORD</span>
                  <StatusBadge status={selectedPlayer.squadDataStatus} />
                </div>
                <div className="record-identity">
                  <div className="record-number">{selectedPlayer.shirtNumber ?? "—"}</div>
                  <div>
                    <SheetTitle>{selectedPlayer.name}</SheetTitle>
                    <SheetDescription>{selectedPlayer.id}</SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="record-body">
                <section>
                  <h3>Player information</h3>
                  <ValueLine label="Position" value={selectedPlayer.positionCode ?? "Unknown"} status={selectedPlayer.positionStatus} />
                  <ValueLine label="Source position" value={selectedPlayer.sourcePosition} />
                  <ValueLine label="Nationality" value={[selectedPlayer.nationality, selectedPlayer.secondNationality].filter(Boolean).join(" / ")} />
                  <ValueLine label="Date of birth" value={formatDate(selectedPlayer.dateOfBirth)} />
                  <ValueLine label="Calculated age" value={getAge(selectedPlayer.dateOfBirth)?.toString() ?? "Unknown"} />
                  <ValueLine label="Height" value={selectedPlayer.heightCm ? `${selectedPlayer.heightCm} cm` : "Unknown"} />
                  <ValueLine label="Preferred foot" value={selectedPlayer.preferredFoot} />
                </section>

                <section>
                  <h3>Squad relationship</h3>
                  <ValueLine label="Shirt number" value={selectedPlayer.shirtNumber?.toString() ?? "Unknown"} status={selectedPlayer.shirtNumberStatus} />
                  <ValueLine label="Joined" value={formatDate(selectedPlayer.joinDate)} />
                  <ValueLine label="Registration" value={selectedPlayer.registrationStatus} />
                  <ValueLine label="Loan status" value={selectedPlayer.loanStatus} />
                  <ValueLine label="Parent club" value={selectedPlayer.parentClub ?? "Unknown"} />
                </section>

                {selectedPlayer.aliases.length ? (
                  <section>
                    <h3>Known aliases</h3>
                    <div className="alias-list">
                      {selectedPlayer.aliases.map((alias) => <span key={alias}>{alias}</span>)}
                    </div>
                  </section>
                ) : null}

                <section className="source-card">
                  <div>
                    <ShieldCheck size={18} />
                    <div>
                      <span>Current squad source</span>
                      <strong>{selectedPlayer.squadSourceName ?? "Unknown"}</strong>
                    </div>
                  </div>
                  {selectedPlayer.squadSourceUrl ? (
                    <a href={selectedPlayer.squadSourceUrl} target="_blank" rel="noreferrer">
                      Open source <ArrowUpRight size={15} />
                    </a>
                  ) : (
                    <span className="unknown-value">No source URL available</span>
                  )}
                </section>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </main>
  );
}
