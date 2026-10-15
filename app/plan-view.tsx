"use client";
import { CheckCircle2, CircleDashed, DatabaseZap, Trophy, Video } from "lucide-react";
import type { PipelineSummary } from "@/application/data-status.server";
import { fixtureDateLabel } from "../application/matchday-fixture-state.mjs";
import { tr } from "./i18n";
import "./plan-view.css";

type Phase = { days: string; title: string; icon: typeof DatabaseZap; goal: string; items: string[]; outcome: string };

// A proposal, not a record: every line is a plan item. Facts on this page come only from the summary.
const phases: Phase[] = [
  { days: "Days 1–30", title: "Automate what the demo does by hand", icon: DatabaseZap,
    goal: "Every result, line-up and match report in the system without anyone pressing a button.",
    items: [
      "Scheduled update after every matchday, with an alert when an official document is late or does not add up",
      "Move the published data into the club's database, with history and access for staff only",
      "Agree with the coaches what the weekly opposition report must answer, and fix its layout",
    ],
    outcome: "Monday morning: the next-opponent report is ready before the staff meeting." },
  { days: "Days 31–60", title: "Cover every competition and season", icon: Trophy,
    goal: "One pipeline for Thai League 1, 2 and 3, the FA Cup and the League Cup.",
    items: [
      "Turn on the competitions the code already supports and check them against the official tables",
      "Opponent trends across the season: when they score and concede, cards, substitution patterns, line-up changes",
      "Player minutes over rolling weeks for squad planning, from official match reports",
    ],
    outcome: "Any opponent in any competition, with the same report and the same checks." },
  { days: "Days 61–90", title: "Video and set pieces", icon: Video,
    goal: "Add what the official documents do not record, starting with corners.",
    items: [
      "Corner Report: tag every corner from match video (taker, delivery, target zone, outcome) and show it on a 3D pitch",
      "Post-match pack within hours of the final whistle: result, line-ups, events, set pieces",
      "Review with the coaching staff and agree the next quarter's priorities",
    ],
    outcome: "Set-piece preparation backed by tagged video, not memory." },
];

export function PlanView({ summary: s }: { summary: PipelineSummary }) {
  const today = [
    { value: s.competitions, label: tr("competitions synced") },
    { value: s.finished.toLocaleString("en-US"), label: tr("official results") },
    { value: s.players.toLocaleString("en-US"), label: tr("players with season stats") },
    { value: s.withEvents.toLocaleString("en-US"), label: tr("match reports read automatically") },
    { value: `${s.checksPassed}/${s.checks}`, label: tr("automated checks passed") },
  ];
  return (
    <section className="plan-page" aria-labelledby="plan-title">
      <header className="plan-heading">
        <p className="plan-eyebrow">{tr("PROPOSAL")}</p>
        <h1 id="plan-title">{tr("First 90 days at Police Tero")}</h1>
        <p>{tr("What I would build for the football department, starting from what already works in this demo.")}</p>
      </header>

      <article className="plan-today" aria-label={tr("Working today")}>
        <h2><CheckCircle2 size={18} aria-hidden />{tr("Working today")}<small>{tr("Results to {date}", { date: fixtureDateLabel(s.latestResultDate, { day: "numeric", month: "short", year: "numeric" }) })}</small></h2>
        <ul>{today.map(item => <li key={item.label}><strong>{item.value}</strong><span>{item.label}</span></li>)}</ul>
      </article>

      <ol className="plan-phases">
        {phases.map(({ days, title, icon: Icon, goal, items, outcome }) => (
          <li key={days} className="plan-phase">
            <header><span className="plan-days">{tr(days)}</span><Icon size={20} aria-hidden /></header>
            <h2>{tr(title)}</h2>
            <p className="plan-goal">{tr(goal)}</p>
            <ul>{items.map(item => <li key={item}><CircleDashed size={14} aria-hidden />{tr(item)}</li>)}</ul>
            <p className="plan-outcome"><strong>{tr("Outcome")}:</strong> {tr(outcome)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
