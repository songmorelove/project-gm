# PROJECT GM — Product Architecture V1.0
**Status:** LOCKED  
**Product Type:** Football Department Operating System  
**Purpose:** Canonical scope reference for all future design, data, and development decisions.

> **Owner direction for presentation — 7 October 2026, including feedback after draft 0.5:** The immediate release surface is **Squad, Tactics, Opposition Report, Matchday**, with **Opposition Report** proposed as the English label replacing Team Report, and a global public-view club selector (Tero default). Opposition Report supports opponent preparation within the existing opponent/fixture domain: it defaults to the main club's next scheduled opponent supported by fixture evidence and shows that opponent's recent form, latest evidenced actual XI with its match/date, available statistical leaders and evidenced captain. Selecting another club is explicitly hypothetical preparation, keeps the main club unchanged and must not borrow the real next fixture's details. Distinguish **Next opponent** from **Selected opponent**. When no upcoming fixture is evidenced for the active main-club/season context, show **No upcoming fixture** and offer manual opponent selection; do not invent a fixture or silently substitute a past opponent, arbitrary team or the main club. Loading and lookup failure remain distinct states; changing the main club/season resolves the next opponent again. Tactics/Board remain interactive but temporary, with saved-plan controls hidden. Competitions/Profile/Reports are nested; the other modules below are parked, not deleted. Use the [Design brief](design-drafts/PROJECT_GM_DESIGN_DRAFT.md), [current Roadmap](PROJECT_PM_ROADMAP.md) and [presentation criteria](PILOT_RELEASE_PLAN.md) for this release. The owner supports the other pages' direction and incremental refinement; this is not blanket acceptance of detailed mockups or runtime implementation authorization. V1 remains the long-term domain architecture, not authority to restore all its navigation or persistence workflows in the demo. This change affects presentation, view context and temporary plan state; it does not remove existing data objects, weaken tenant access, authorize new ingestion/deployment, or claim that the new surface is implemented.

---

**Implementation authorization after that design discussion — 7 October 2026:** The owner subsequently approved continuing development. The first bounded slice now adds the four primary menu entries and the read-only Opposition Report route using the existing T2 2026/27 catalogue. This is not completion of the global public club selector, temporary Tactics, statistical leaders, or nationwide/two-season coverage. Current implementation/QC limits are recorded in the [Roadmap](PROJECT_PM_ROADMAP.md#สถานะปัจจุบัน--เริ่มพัฒนารุ่นสี่หน้าแล้ว); existing authentication, tenant access, stored plans and data remain unchanged.

## 1. North Star

> **PROJECT GM is a Football Department Operating System that connects squad management, coaching, match preparation, competition intelligence and recruitment in one workflow.**

The system is designed for the football side of a professional club.

It is **not** a general club ERP.

---

## 2. Core Product Flow

```text
SCOUT PLAYER
      ↓
RECRUIT
      ↓
SIGN
      ↓
SQUAD / REGISTER
      ↓
TRAIN
      ↓
PREPARE TACTICS
      ↓
ANALYSE OPPONENT
      ↓
SELECT MATCH SQUAD
      ↓
PLAY MATCH
      ↓
MATCH REPORT
      ↓
UPDATE PLAYER / TEAM DATA
      ↓
REVIEW
      ↓
NEXT MATCH
```

Every module must support one or more steps in this workflow.

If a proposed feature cannot clearly explain which part of this workflow it improves, it does **not** belong in the current scope.

---

# 3. Product Architecture

```text
PROJECT GM
│
├── 01. HOME / TODAY
│   ├── Today Schedule
│   ├── Next Match
│   ├── Squad Status
│   ├── Tasks / Alerts
│   └── Recent Updates
│
├── 02. SQUAD
│   ├── Squad List
│   │
│   ├── Player Profile
│   │   ├── Overview
│   │   ├── Position
│   │   ├── Season Usage
│   │   ├── Contract
│   │   ├── Injury History
│   │   ├── Registration
│   │   ├── Discipline
│   │   └── Data / History
│   │
│   ├── Squad Depth
│   │
│   ├── Squad Status
│   │   ├── Available
│   │   ├── Injured
│   │   ├── Doubtful
│   │   ├── Suspended
│   │   ├── Not Registered
│   │   └── Match Ineligible
│   │
│   ├── Contracts
│   └── Registration
│
├── 03. TACTICS
│   ├── Formation & XI
│   │   ├── Starting XI
│   │   ├── Bench
│   │   └── Remaining Squad
│   │
│   ├── In Possession
│   ├── Out of Possession
│   ├── Possession Won
│   ├── Possession Lost
│   │
│   ├── Set Pieces
│   │   ├── Corners
│   │   │   ├── Attacking Left
│   │   │   ├── Attacking Right
│   │   │   ├── Defending Left
│   │   │   └── Defending Right
│   │   ├── Free Kicks
│   │   ├── Throw-ins
│   │   ├── Penalties
│   │   └── Player Responsibilities
│   │
│   └── Tactical Board
│       ├── Players / Opponents
│       ├── Movement
│       ├── Pass
│       ├── Dribble
│       ├── Zones
│       ├── Frames
│       ├── Animation
│       └── Save / Attach Board
│
├── 04. CALENDAR
│   ├── Team Calendar
│   ├── Matches
│   │
│   ├── Training Planner
│   │   ├── Session Objective
│   │   ├── Training Blocks / Drills
│   │   ├── Duration
│   │   ├── Player Groups
│   │   ├── Tactical Board
│   │   └── Session Notes
│   │
│   ├── Recovery
│   ├── Travel
│   └── Club Events
│
├── 05. FIXTURES
│   └── Match Centre
│       ├── Match Information
│       │   ├── Date
│       │   ├── Kick-off
│       │   ├── Venue
│       │   ├── Competition
│       │   ├── Matchday
│       │   ├── Home / Away
│       │   ├── Officials
│       │   └── Operational Information
│       │
│       ├── Match Squad
│       │   ├── Starting XI
│       │   ├── Bench
│       │   ├── Not Selected
│       │   └── Eligibility / Status
│       │
│       ├── Tactical Plan
│       │   ├── Formation
│       │   ├── In Possession
│       │   ├── Out of Possession
│       │   ├── Transitions
│       │   ├── Set Pieces
│       │   └── Tactical Boards
│       │
│       ├── Opponent Report
│       │
│       └── Match Report
│           ├── Result
│           ├── Lineup
│           ├── Substitutions
│           ├── Match Events
│           ├── Player Minutes
│           ├── Team Statistics
│           ├── Player Statistics
│           ├── Staff Notes
│           └── Tactical Review
│
├── 06. OPPONENTS
│   ├── Opponent Overview
│   ├── Opponent Squad
│   ├── Recent Form
│   ├── Recent XI
│   ├── Formations Used
│   ├── Tactical Trends
│   ├── Key Players
│   ├── Set Pieces
│   │
│   └── Opponent Reports
│       ├── Build-up
│       ├── Attacking
│       ├── Defensive
│       ├── Transitions
│       ├── Set Pieces
│       ├── Key Players
│       ├── Analyst Notes
│       └── Tactical Boards / Clips
│
├── 07. COMPETITIONS
│   ├── League Table
│   ├── Fixtures & Results
│   ├── Player Leaders
│   │   ├── Goals
│   │   ├── Assists
│   │   └── Average Rating
│   └── Team of the Week
│
├── 08. SCOUTING
│   ├── Player Database
│   ├── Player Search
│   ├── Watchlist
│   ├── Shortlist
│   │
│   ├── Scout Reports
│   │   ├── Match Observed
│   │   ├── Position
│   │   ├── Strengths
│   │   ├── Concerns
│   │   ├── Scout Notes
│   │   └── Recommendation
│   │
│   ├── Player Comparison
│   │
│   └── Recruitment Pipeline
│       ├── Identified
│       ├── Watching
│       ├── Scouted
│       ├── Shortlisted
│       ├── Contact
│       ├── Negotiation
│       └── Signed / Rejected
│
└── 09. CLUB OVERVIEW
    ├── Squad Snapshot
    ├── Squad Status
    ├── Contract Overview
    ├── Competition Status
    ├── Upcoming Fixtures
    ├── Recruitment Status
    └── Key Alerts
```

---

# 4. System Layer

The following capabilities sit underneath the football modules and should **not** become primary navigation unless a real workflow requires it.

```text
SYSTEM LAYER
│
├── Users & Roles
│   ├── GM / Sporting Director
│   ├── Head Coach
│   ├── Assistant Coach
│   ├── Analyst
│   ├── Football Operations / Team Manager
│   ├── Recruitment / Scout
│   └── Medical / Performance
│
├── Permissions
│
├── Data Governance
│   ├── Data Source
│   ├── Verified / Public / Unknown
│   ├── Last Updated
│   ├── Change History
│   └── Audit Log
│
├── Documents & Attachments
├── Notifications / Alerts
└── Data Quality
```

---

# 5. Locked Product Principles

## 5.1 No standalone Availability module

Availability is a **player status and system logic**, not a primary module.

Examples:

- Injury → Player Profile / Squad Status
- Suspension → Player Profile / Match Squad
- Registration → Squad / Player Profile
- Match eligibility → Match Squad / Tactics
- Fitness → Squad Status / Training / Match Squad

Status follows the player throughout the product.

---

## 5.2 Master Tactics and Fixture Tactics are different

### TACTICS
Represents reusable team tactical philosophy and templates.

### FIXTURE > Tactical Plan
Represents the plan for one specific match.

A fixture plan may copy from a master tactic and then be edited without changing the master template.

---

## 5.3 Opponent knowledge and match-specific opponent reports are different

### OPPONENTS
Persistent opponent knowledge base.

### FIXTURE > Opponent Report
Match-specific report selected or prepared for that fixture.

---

## 5.4 Tactical Board is a shared tool

A tactical board can be attached to:

- Master Tactic
- Training Session
- Fixture Tactical Plan
- Opponent Report

Do not build isolated tactical-board implementations inside each module.

---

## 5.5 Player is a core object

Player-related information should stay connected to the player record.

Examples:

- Contract
- Injury
- Suspension
- Registration
- Performance
- Match usage
- Scouting history

Avoid building disconnected pages that make the user search for the same player in multiple silos.

---

## 5.6 Separate Fact, Internal Data and Analysis

```text
PUBLIC / VERIFIED FACT
        ≠
INTERNAL CLUB DATA
        ≠
ANALYSIS / OPINION
```

### Public / Verified Fact
Examples:
- DOB
- Match result
- Minutes played
- Publicly reported contract
- Competition table

### Internal Club Data
Examples:
- Salary
- Internal contract documents
- Training notes
- Medical status
- Tactical plan
- Registration documents

### Analysis / Opinion
Examples:
- Opponent weakness
- Scout recommendation
- Tactical interpretation
- Recruitment recommendation

The UI and data model should make these categories distinguishable.

---

## 5.7 Project GM stops at the Football Department

Current scope excludes:

- Accounting
- Payroll
- Ticketing
- Fan CRM
- Marketing
- Merchandise
- General HR
- Stadium operations
- Club-wide ERP functions

These are outside the North Star unless a future strategic decision explicitly changes the product scope.

---

# 6. Product Scope Guard

Before adding any new feature, answer all five questions:

1. **Which football-department role uses it?**
2. **Which step of the Core Product Flow does it improve?**
3. **Which existing module should own it?**
4. **Does it require a new module, or can it live inside an existing object/workflow?**
5. **Is it required for the current version, or should it go to the Parking Lot?**

If these questions cannot be answered clearly, **do not build it yet**.

---

# 7. Parking Lot Policy

New ideas are welcome, but a new idea does not automatically become scope.

Use:

```text
IDEA PARKING LOT

- Idea
- Problem it solves
- User / role
- Related module
- Priority
- Evidence from real club workflow
- Revisit version
```

Examples of ideas that should remain in Parking Lot until justified:

- AI Assistant
- GPS / wearable integrations
- Advanced video analysis
- Academy module
- Agent management
- Financial modelling
- Automated recruitment recommendation
- External data-provider integrations
- Mobile native app
- New competition modules
- New operational modules not yet validated by a club

---

# 8. Change-Control Rule

This Architecture is **V1.0 LOCKED**.

Do not edit the core architecture because of one new idea.

A change to the architecture requires at least one of:

1. Evidence from a real football-club workflow
2. A repeated UX problem that cannot be solved inside the existing architecture
3. A critical missing football-department workflow
4. A strategic change in the Product North Star

When a change is approved:

```text
V1.0 → V1.1
```

Document:

- What changed
- Why it changed
- Which workflows are affected
- Which data objects are affected
- Which pages are affected

---

# 9. Current Development Rule

Build by **workflow and module**, not by random feature ideas.

Recommended loop:

```text
DEFINE
  ↓
BUILD
  ↓
MINI QC
  ↓
LOCK
  ↓
NEXT MODULE
```

Critical bugs must be fixed before moving on.

Non-critical polish can wait for the final product-wide QA pass.

---

# 10. Definition of Product Success

Project GM succeeds when a football-department user can move through the daily football workflow without needing disconnected spreadsheets, notes and tools for every step.

The desired experience is:

```text
Today
  ↓
Squad
  ↓
Training
  ↓
Tactics
  ↓
Opponent
  ↓
Fixture
  ↓
Match
  ↓
Report
  ↓
Review
```

The product should feel like one connected football operating environment — not a collection of dashboards.

---

# 11. Canonical Scope Question

> **Do not ask: “What page should we add next?”**

Ask:

> **“What football workflow are we solving, who is doing it, and where should that workflow live inside the existing architecture?”**

This document is the canonical scope reference for **Project GM V1.0**.
