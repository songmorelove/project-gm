"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Database,
  FileClock,
  Footprints,
  ImageOff,
  LayoutGrid,
  ShieldCheck,
  Shirt,
  UserRound,
  UsersRound,
} from "lucide-react";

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
import { Slider } from "@/components/ui/slider";
import { DataStatus, SquadPlayer, squad, squadSeason } from "./squad-data";

const positionOrder = ["GK", "RB", "CB", "LB", "DM", "CM", "AM", "RW", "LW", "ST"];
const policeTeroCrestUrl = "https://upload.wikimedia.org/wikipedia/fr/0/0b/Police_Tero%2C_2018.png";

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

function formatSalary(value: number | null | undefined) {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(value);
}

function getStat(player: SquadPlayer, key: "appearances" | "substituteAppearances" | "goals" | "assists") {
  const value = player[key];
  if (value != null) return value;
  return squadSeason.competitiveMatchesPlayed === 0 ? 0 : null;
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
    return <img alt={`${player.name} portrait`} className={large ? "player-portrait large" : "player-portrait"} src={player.photoUrl} />;
  }

  return (
    <div className={large ? "portrait-placeholder large" : "portrait-placeholder"} aria-label="Player photo not yet sourced">
      {large ? <UserRound aria-hidden="true" /> : <span>{initials(player.name)}</span>}
      {large ? <small><ImageOff size={12} /> PHOTO NOT YET SOURCED</small> : null}
    </div>
  );
}

function ClubCrest({ small = false }: { small?: boolean }) {
  return (
    <span className={small ? "club-mark small" : "club-mark"}>
      <img
        alt="Police Tero FC crest"
        draggable={false}
        loading="eager"
        referrerPolicy="no-referrer"
        src={policeTeroCrestUrl}
      />
    </span>
  );
}

const navItems = [
  { label: "Squad", icon: UsersRound, active: true },
  { label: "Calendar & Fixtures", icon: CalendarDays, active: false },
  { label: "Player profile", icon: Shirt, active: false },
  { label: "Squad depth", icon: LayoutGrid, active: false },
  { label: "Contracts", icon: FileClock, active: false },
  { label: "Overview", icon: Database, active: false },
];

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

function sortValue(player: SquadPlayer, key: SortKey): string | number | null {
  switch (key) {
    case "number": return player.shirtNumber;
    case "player": return player.name;
    case "position": return player.positionCode ? positionOrder.indexOf(player.positionCode) : null;
    case "nationality": return player.nationality;
    case "age": return getAge(player.dateOfBirth);
    case "height": return player.heightCm;
    case "foot": return player.preferredFoot;
    case "salary": return player.salary ?? null;
    case "contract": return player.contractEnd;
    case "appearances": return getStat(player, "appearances");
    case "goals": return getStat(player, "goals");
    case "assists": return getStat(player, "assists");
    case "rating": return player.averageRating ?? null;
    case "form": return player.recentForm?.filter((item): item is number => item != null).at(-1) ?? null;
  }
}

export default function Home() {
  const [sortKey, setSortKey] = useState<SortKey>("number");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [selectedPlayer, setSelectedPlayer] = useState<SquadPlayer | null>(null);
  const [scrollPercent, setScrollPercent] = useState(0);
  const [tableHasOverflow, setTableHasOverflow] = useState(false);
  const [isDraggingTable, setIsDraggingTable] = useState(false);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({ active: false, moved: false, startX: 0, startScrollLeft: 0 });
  const suppressPlayerClickRef = useRef(false);

  function getTableScroller() {
    return tableScrollRef.current?.querySelector<HTMLDivElement>("[data-slot='table-container']") ?? null;
  }

  const sortedPlayers = useMemo(() => [...squad].sort((a, b) => {
    const aValue = sortValue(a, sortKey);
    const bValue = sortValue(b, sortKey);
    if (aValue == null && bValue == null) return a.name.localeCompare(b.name);
    if (aValue == null) return 1;
    if (bValue == null) return -1;
    const comparison = typeof aValue === "number" && typeof bValue === "number"
      ? aValue - bValue
      : String(aValue).localeCompare(String(bValue));
    return (sortDirection === "asc" ? comparison : -comparison) || a.name.localeCompare(b.name);
  }), [sortDirection, sortKey]);

  useEffect(() => {
    const table = getTableScroller();
    if (!table) return;

    const updateNavigator = () => {
      const maxScroll = Math.max(table.scrollWidth - table.clientWidth, 0);
      setTableHasOverflow(maxScroll > 1);
      setScrollPercent(maxScroll > 0 ? (table.scrollLeft / maxScroll) * 100 : 0);
    };

    updateNavigator();
    const observer = new ResizeObserver(updateNavigator);
    observer.observe(table);
    table.addEventListener("scroll", updateNavigator, { passive: true });
    window.addEventListener("resize", updateNavigator);

    return () => {
      observer.disconnect();
      table.removeEventListener("scroll", updateNavigator);
      window.removeEventListener("resize", updateNavigator);
    };
  }, []);

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDirection("asc");
  }

  function scrollTable(direction: -1 | 1) {
    getTableScroller()?.scrollBy({ left: direction * 430, behavior: "smooth" });
  }

  function setTableScroll(values: number[]) {
    const table = getTableScroller();
    if (!table) return;
    const maxScroll = Math.max(table.scrollWidth - table.clientWidth, 0);
    table.scrollLeft = (values[0] / 100) * maxScroll;
    setScrollPercent(values[0]);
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
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <ClubCrest />
          <div><p>PROJECT GM</p><strong>POLICE TERO FC</strong></div>
        </div>
        <div className="season-block"><span>ACTIVE SEASON</span><strong>2026 / 27</strong><small>Thai League 2</small></div>
        <nav aria-label="Primary navigation">
          <p className="nav-label">FOOTBALL OPERATIONS</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button className={item.active ? "nav-item active" : "nav-item"} disabled={!item.active} key={item.label} type="button">
                <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{!item.active ? <small>Next</small> : <ChevronRight size={15} />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-note"><ShieldCheck size={17} /><div><strong>Public-data prototype</strong><span>Built for portfolio demonstration. No internal club data.</span></div></div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="mobile-brand"><ClubCrest small /><strong>PROJECT GM</strong></div>
          <div className="breadcrumb"><span>Football Operations</span><ChevronRight size={14} /><strong>Squad</strong></div>
          <div className="topbar-meta"><span className="live-indicator"><i /> DATASET V3</span><span>Updated 26 Aug 2026</span></div>
        </header>

        <div className="mobile-nav" role="navigation" aria-label="Mobile navigation">
          {navItems.map((item) => <button className={item.active ? "active" : ""} disabled={!item.active} key={item.label}>{item.label}</button>)}
        </div>

        <div className="workspace-body">
          <section className="data-panel" aria-label="First team squad table">
            <div className="table-meta">
              <div className="squad-summary">
                <span className="player-count"><strong>{squad.length}</strong><small>PLAYERS</small></span>
                <span className="season-pill">SEASON {squadSeason.label}</span>
                <span className="cutoff-label">Competitive stats · Updated {squadSeason.cutoff}</span>
              </div>
              <span className="sort-hint">SELECT A COLUMN HEADER TO SORT</span>
            </div>

            <div className={tableHasOverflow ? "table-navigator" : "table-navigator is-hidden"} aria-label="Table horizontal navigation">
              <span className="navigator-label">DRAG TABLE TO MOVE</span>
              <button aria-label="Show previous columns" disabled={!tableHasOverflow || scrollPercent <= 0} onClick={() => scrollTable(-1)} type="button"><ArrowLeft size={14} /></button>
              <Slider
                aria-label="Scroll across squad table columns"
                className="navigator-slider"
                disabled={!tableHasOverflow}
                max={100}
                min={0}
                onValueChange={setTableScroll}
                step={0.5}
                value={[scrollPercent]}
              />
              <button aria-label="Show next columns" disabled={!tableHasOverflow || scrollPercent >= 99.5} onClick={() => scrollTable(1)} type="button"><ArrowRight size={14} /></button>
              <span className="navigator-edge">{scrollPercent < 50 ? "IDENTITY" : "PERFORMANCE"}</span>
            </div>

            <div
              className={isDraggingTable ? "table-scroll is-dragging" : "table-scroll"}
              onPointerCancel={finishTableDrag}
              onPointerDown={startTableDrag}
              onPointerMove={moveTableDrag}
              onPointerUp={finishTableDrag}
              ref={tableScrollRef}
            >
              <Table className="squad-table">
                <TableHeader>
                  <TableRow>
                    <SortableHead label="NO." sortKey="number" activeKey={sortKey} direction={sortDirection} onSort={handleSort} className="number-col sticky-number" />
                    <SortableHead label="PLAYER" sortKey="player" activeKey={sortKey} direction={sortDirection} onSort={handleSort} className="sticky-player" />
                    <SortableHead label="POSITION" sortKey="position" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="NATIONALITY" sortKey="nationality" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="AGE" sortKey="age" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="HEIGHT" sortKey="height" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="FOOT" sortKey="foot" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="SALARY" sortKey="salary" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="CONTRACT EXPIRES" sortKey="contract" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="APPS (SUB)" sortKey="appearances" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="GOALS" sortKey="goals" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="ASSISTS" sortKey="assists" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="AVG RATING" sortKey="rating" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <SortableHead label="FORM · LAST 5" sortKey="form" activeKey={sortKey} direction={sortDirection} onSort={handleSort} />
                    <TableHead aria-label="Open details" className="open-col" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedPlayers.map((player) => {
                    const apps = getStat(player, "appearances");
                    const subs = getStat(player, "substituteAppearances");
                    const goals = getStat(player, "goals");
                    const assists = getStat(player, "assists");
                    return (
                      <TableRow className="player-row" key={player.id} onClick={() => openPlayer(player)} onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedPlayer(player); }
                      }} tabIndex={0}>
                        <TableCell className="shirt-number sticky-number">{player.shirtNumber ?? "—"}</TableCell>
                        <TableCell className="sticky-player"><div className="player-cell"><PlayerPortrait player={player} /><div><strong>{player.name}</strong><span>{player.id}</span></div></div></TableCell>
                        <TableCell><span className={player.positionCode ? "position-chip" : "position-chip unknown"}>{player.positionCode ?? "—"}</span></TableCell>
                        <TableCell>{player.nationality}</TableCell>
                        <TableCell>{getAge(player.dateOfBirth) ?? "—"}</TableCell>
                        <TableCell>{player.heightCm ? `${player.heightCm} cm` : "—"}</TableCell>
                        <TableCell>{player.preferredFoot || "—"}</TableCell>
                        <TableCell className="muted-data">{formatSalary(player.salary)}</TableCell>
                        <TableCell>{player.contractEnd ? formatDate(player.contractEnd) : <span className="unknown-value">—</span>}</TableCell>
                        <TableCell className="stat-cell">{apps ?? "—"} <span>({subs ?? "—"})</span></TableCell>
                        <TableCell className="stat-cell">{goals ?? "—"}</TableCell>
                        <TableCell className="stat-cell">{assists ?? "—"}</TableCell>
                        <TableCell className="stat-cell">{player.averageRating?.toFixed(2) ?? "—"}</TableCell>
                        <TableCell><div className="form-strip" aria-label="Last five match ratings">{Array.from({ length: 5 }, (_, index) => {
                          const rating = player.recentForm?.[index];
                          return <span className={rating == null ? "empty" : ""} key={index}>{rating?.toFixed(1) ?? "—"}</span>;
                        })}</div></TableCell>
                        <TableCell><ChevronRight className="row-arrow" size={17} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </section>

          <footer className="data-disclaimer"><Database size={15} /><span>Prototype based on public sources. League appearances are 0 (0) because no 2026/27 competitive match had been recorded at the dataset cutoff. Salary, rating and form remain — until source-supported data is added.</span></footer>
        </div>
      </section>

      <Sheet open={Boolean(selectedPlayer)} onOpenChange={(open) => !open && setSelectedPlayer(null)}>
        <SheetContent className="record-sheet">
          {selectedPlayer ? (
            <>
              <SheetHeader className="record-header">
                <div className="record-kicker"><span>PLAYER PROFILE / {squadSeason.label}</span><StatusBadge status={selectedPlayer.squadDataStatus} /></div>
                <div className="record-hero">
                  <PlayerPortrait player={selectedPlayer} large />
                  <div className="record-identity"><span className="record-number">#{selectedPlayer.shirtNumber ?? "—"}</span><SheetTitle>{selectedPlayer.name}</SheetTitle><SheetDescription>{selectedPlayer.id}</SheetDescription><div className="identity-chips"><span>{selectedPlayer.positionCode ?? "UNMAPPED"}</span><span>{selectedPlayer.nationality}</span><span>{getAge(selectedPlayer.dateOfBirth) ?? "—"} YRS</span></div></div>
                </div>
              </SheetHeader>

              <div className="record-body">
                <section className="season-stat-section">
                  <div className="section-heading"><div><BarChart3 size={16} /><h3>Season performance</h3></div><span>AS OF {squadSeason.cutoff.toUpperCase()}</span></div>
                  <div className="performance-grid">
                    <article><span>APPEARANCES</span><strong>{getStat(selectedPlayer, "appearances") ?? "—"}</strong></article>
                    <article><span>AS SUBSTITUTE</span><strong>{getStat(selectedPlayer, "substituteAppearances") ?? "—"}</strong></article>
                    <article><span>GOALS</span><strong>{getStat(selectedPlayer, "goals") ?? "—"}</strong></article>
                    <article><span>ASSISTS</span><strong>{getStat(selectedPlayer, "assists") ?? "—"}</strong></article>
                    <article><span>AVG RATING</span><strong>{selectedPlayer.averageRating?.toFixed(2) ?? "—"}</strong></article>
                  </div>
                  <div className="detail-form-row"><span>FORM · LAST 5</span><div className="form-strip large">{Array.from({ length: 5 }, (_, index) => {
                    const rating = selectedPlayer.recentForm?.[index];
                    return <i className={rating == null ? "empty" : ""} key={index}>{rating?.toFixed(1) ?? "—"}</i>;
                  })}</div></div>
                </section>

                <div className="record-columns">
                  <section>
                    <div className="section-heading"><div><UserRound size={16} /><h3>Player information</h3></div></div>
                    <ValueLine label="Position" value={selectedPlayer.positionCode ?? "Unknown"} status={selectedPlayer.positionStatus} />
                    <ValueLine label="Source position" value={selectedPlayer.sourcePosition} />
                    <ValueLine label="Nationality" value={[selectedPlayer.nationality, selectedPlayer.secondNationality].filter(Boolean).join(" / ")} />
                    <ValueLine label="Date of birth" value={formatDate(selectedPlayer.dateOfBirth)} />
                    <ValueLine label="Height" value={selectedPlayer.heightCm ? `${selectedPlayer.heightCm} cm` : "Unknown"} />
                    <ValueLine label="Preferred foot" value={selectedPlayer.preferredFoot} />
                  </section>
                  <section>
                    <div className="section-heading"><div><CalendarDays size={16} /><h3>Squad & contract</h3></div></div>
                    <ValueLine label="Shirt number" value={selectedPlayer.shirtNumber?.toString() ?? "Unknown"} status={selectedPlayer.shirtNumberStatus} />
                    <ValueLine label="Joined" value={formatDate(selectedPlayer.joinDate)} />
                    <ValueLine label="Contract expires" value={formatDate(selectedPlayer.contractEnd)} status={selectedPlayer.contractDataStatus} />
                    <ValueLine label="Salary" value={formatSalary(selectedPlayer.salary)} />
                    <ValueLine label="Loan status" value={selectedPlayer.loanStatus} />
                    <ValueLine label="Parent club" value={selectedPlayer.parentClub ?? "Unknown"} />
                  </section>
                </div>

                {selectedPlayer.aliases.length ? <section><div className="section-heading"><div><Footprints size={16} /><h3>Known aliases</h3></div></div><div className="alias-list">{selectedPlayer.aliases.map((alias) => <span key={alias}>{alias}</span>)}</div></section> : null}

                <section>
                  <div className="section-heading"><div><ShieldCheck size={16} /><h3>Source lineage</h3></div></div>
                  <div className="source-grid">
                    <article className="source-card"><div><span>Current squad</span><strong>{selectedPlayer.squadSourceName ?? "Unknown"}</strong></div>{selectedPlayer.squadSourceUrl ? <a href={selectedPlayer.squadSourceUrl} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={14} /></a> : null}</article>
                    <article className="source-card contract-source"><div><span>Contract</span><strong>{selectedPlayer.contractSourceName ?? "Unknown"}</strong></div>{selectedPlayer.contractSourceUrl ? <a href={selectedPlayer.contractSourceUrl} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={14} /></a> : null}</article>
                    <article className="source-card stats-source"><div><span>Season statistics</span><strong>{squadSeason.statsSourceName}</strong></div><a href={squadSeason.statsSourceUrl} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={14} /></a></article>
                  </div>
                </section>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </main>
  );
}
