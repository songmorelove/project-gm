# ENG-014 — Source Gate A

Status: Founder approved strategy on 9 September 2026; NOT approval to ingest or publish. Original research conclusions below remain the Gate A record.
Research dates: 8–9 September 2026 (ICT). Branch: `eng-014-league-wide-squad-player-data-v1`; baseline `cdc0738ea9b5ac5911b90b01afb9a7f505ce950b`.

## Scope and method

### Founder approval and credential stop (9 September 2026)

Founder approved provider-neutral local model implementation and prioritizes Sportmonks, then API-Football for bounded evaluation. Sofascore extraction and player imagery remain excluded. No source observation may silently replace the protected Police Tero baseline. Full collection, provider writes and paid activation remain unauthorized.

The follow-up public-documentation check reached the explicit account/credential stop before implementation began. Sportmonks directs reliable league-feature checks to authenticated MySportmonks subscription/data coverage or dynamic API endpoints: https://docs.sportmonks.com/v3/tutorials-and-guides/tutorials/data-features-per-league . Exact 2026/27 Thai roster completeness and populated fields cannot be certified from the public marketing catalogue. A Founder-approved account with appropriate Thai-league entitlement and a securely injected token, or a provider-supplied written coverage statement/sample, is required. A free account alone must not be assumed to include Thai competitions. No account or trial was opened.

API-Football likewise exposes season-specific coverage through its authenticated documented leagues endpoint; its public coverage page lists T1/T2 but does not establish populated 2026/27 player fields. A separately approved account/key and current-season entitlement are needed for payload validation; free-plan season restrictions may prevent that check. No key was requested in chat. No subscription is authorized by this finding.

Next approval should specify either provider-supplied written evidence (Founder provides it, or separately authorizes outreach), or a bounded account/API evaluation with explicit league entitlement, request ceiling, billing ceiling and secure local secret injection. Do not activate a card-backed Sportmonks trial merely to discover coverage. Local implementation remains authorized but not yet executed at this credential stop; no migration, adapter or test implementation is claimed complete.

Bounded normal public-page research, official provider documentation and existing repository audit only. No scraping, private endpoints, authenticated data-feed requests, subscriptions, provider writes, migrations, roster downloads or canonical changes. Counts below are observations of public-page presentation, not registration totals. Cached pages and language variants can differ. A current fixture on a page does not date its roster. Unknown coverage is explicitly retained rather than inferred from generic profile boilerplate.

## Recommendation

Use an official-first, evidence-preserving strategy. Seek an authorized Thai League/FA registration export or written data-use arrangement; use club announcements to corroborate membership. Evaluate API-Football and Sportmonks using a separately approved, bounded licensed sample before selecting a feed. Do not use Sofascore as the commercial canonical dataset under its ordinary website terms. Do not represent any candidate as complete T1/T2/T3 coverage yet. Founder approval cannot substitute for rights-holder permission.

## Source comparison

| Candidate | Observed utility / authority | Access and automation | Commercial reuse / attribution / risk |
|---|---|---|---|
| [Thai League](https://thaileague.co.th/v1/) | Official competition publication, current-season news and player/top-scorer surfaces; complete current registration export and persistent player IDs not established | Public web readable at `/v1/`; root page extraction was empty. No documented public roster API or licensed automation path verified | No blanket dataset license established. Request scope, attribution, refresh and retention terms; do not treat official publication as open data |
| [FA Thailand](https://fathailand.org/) | Official registration/rules authority; ENG-013 competition identity evidence remains useful but is not player registration evidence | Selected competition page failed this research access; no bypass attempted. Administrative CMS is not a public data-feed authorization | Request an approved export/permission. Rules about registration do not identify who is registered |
| [Official Buriram team page](https://www.buriramunited.com/en/team) and other official clubs | Buriram visibly supplies player names, shirt numbers, positions, nationality, DOB and profile links; season stamp/completeness not proven | Manual public pages/announcements; club-by-club variability, no uniform feed verified | Club source may corroborate facts, not automatically license photos or automated reuse. Other clubs' complete official rosters remain unverified |
| [Sofascore](https://www.sofascore.com/) | Broad discoverability, roster snapshots and some rich profiles; T3 particularly uneven | Normal web only; no permitted canonical extraction path established | Website terms restrict commercial use/extraction; reference candidate, not selected feed |
| [API-Football coverage](https://www.api-football.com/coverage) | T1/T2 listed; T3 not listed. Season/fixture feature coverage varies | Documented key-authenticated API; no account or payload tested | Contract/competition publication rights require review; images separate |
| [Sportmonks](https://www.sportmonks.com/football-api/) | Structured player/squad and match-data candidate; exact Thai 2026/27 tiers/fields unverified | Documented token API; no trial activated; league selection and quotas apply | App use supported subject to terms; no direct data resale; image rights separate |
| [FotMob Prime Bangkok](https://www.fotmob.com/teams/1814894/squad) | Secondary discovery: squad table with country, age, shirt/position fields; height may be blank | Public web sample only; no licensed API path established | Not proposed for ingestion; commercial reuse and image permissions unverified |

No outreach or paid trial was initiated. No unpublished endpoints were inspected.

## Bounded 12-club sample

Tiers/regions follow the existing ENG-013 reviewed competition crosswalk, not inferred from old search labels. All URLs below are normal Sofascore pages. `R` = roster/list observed but current registration completeness unverified; `P` = partial/cache-only evidence; `O` = directly observed on a bounded player profile; `U` = not established in this sample, not proof of absence. Profile field observations do not assert every player has that field. `A` = apparent current club association, not verified registration. No provider player ID has been proven stable across seasons; a numeric team URL is NOT a player ID.

| Tier / region | Club / source | Roster | Profile | Stable player ID | DOB | Nationality | Height | Foot | Position | Shirt | Membership | 2026/27 stats |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T1 | [Buriram](https://www.sofascore.com/football/team/buriram-united/34218) | R: 35 | O | U; profile key observed | O | O | O | O | O | O | A | U |
| T1 | [Port](https://www.sofascore.com/football/team/port-fc/40661) | R: 33 | U | U | U | U | U | U | R | U | A | U |
| T1 | [Bangkok United](https://www.sofascore.com/football/team/true-bangkok-united/85741) | R: 40 | U | U | U | U | U | U | U | U | A | U |
| T2 | [Police Tero](https://www.sofascore.com/football/team/police-tero/66562) | R: 25 | U | U | U | U | U | U | R | U | A | U |
| T2 | [Chiangmai United](https://www.sofascore.com/football/team/chiangmai-united/269703) | R: 29 | U | U | U | U | U | U | U | U | A | U |
| T2 | [Pattaya United](https://www.sofascore.com/football/team/pattaya-united/370885) | R: 30 | U | U | U | U | U | U | U | U | A | U |
| T3 North | [Chiangmai FC](https://www.sofascore.com/football/team/chiangmai-fc/224814) | R: 13 | U | U | U | U | U | U | R | U | A | U |
| T3 Central | [Prime Bangkok](https://www.sofascore.com/football/team/prime-bangkok-fc/397313) | P: language/cache disagreement; no accepted total | U | U | U | U | U | U | P | U | P | U |
| T3 Northeast | [Udon United](https://www.sofascore.com/football/team/udon-united/354460) | R: 21 | U | U | U | U | U | U | R | U | A | U |
| T3 East | [Royal Thai Fleet](https://www.sofascore.com/football/team/royal-thai-fleet-fc/312548) | P: localized cached page; English access failed | U | U | U | U | U | U | U | U | P | U |
| T3 West | [Bangkok FC](https://www.sofascore.com/football/team/bangkok-fc/252077) | R: 27 | U | U | U | U | U | U | R | U | A | U |
| T3 South | [Nakhon Si United](https://www.sofascore.com/football/team/nakhon-si-united/281867) | R: 22 | U | U | U | U | U | U | U | U | A | U |

This meets geographic discovery sampling, NOT full per-player field verification. Uninspected profiles remain U; generic site text advertising DOB/foot/statistics does not upgrade them. Further sampling should be targeted after rights/source approval, not exhaustive public-site collection.

The [Bissoli profile](https://www.sofascore.com/football/player/guilherme-bissoli/913594) exposes DOB, nationality, height, preferred foot, position and shirt. Numeric URL key and displayed Sofascore Player ID are distinct namespaces; neither becomes a Project GM primary key. Profile-level statistics features do not prove 2026/27 completeness for Thai leagues. Some sampled pages still showed past dates as upcoming, so retrieval time alone cannot establish freshness.

## Sofascore rights decision

[Terms](https://www.sofascore.com/terms-and-conditions), normal-browser review: personal-use limitations; commercial copying requires consent; database extraction/reuse and scraping/aggregation are restricted. Automated access is not an approved workaround. Attribution is not a substitute for permission; permitted platform sharing/widgets are not a general dataset license. Third-party imagery requires separate rights. These are engineering risk conclusions, not a legal opinion.

Its [official API FAQ](https://sofascore.helpscoutdocs.com/article/129-sports-data-api-availability), updated November 2025, says provider agreements prevent supplying sports data through API endpoints and points media to widgets. No official public canonical sports-data API suitable for this task was established. Do not use third-party wrappers as evidence of authorization. Visible facts do not confer blanket permission to extract and republish the database.

## Paid providers, conditions and costs

[API-Football pricing](https://www.api-football.com/pricing): free 100 requests/day with season limits; Pro USD19/month, 7,500/day. Monthly-plan annualized cost USD228, not an annual quote; tax/FX and rights fees excluded. Per-minute limits must be confirmed before any integration. Its [terms](https://www.api-football.com/terms) do not grant competition publication rights; images are third-party material. No paid request/sample occurred.

[Sportmonks pricing](https://www.sportmonks.com/football-api/plans-pricing/): Starter from EUR29/month; annualized monthly cost EUR348 before VAT/add-ons. [Quota guidance](https://www.sportmonks.com/football-api/solutions/live-score-api/) describes Starter 2,000 calls/hour per entity. Confirm Thai league selection and current quote before purchase. [Terms](https://www.sportmonks.com/terms-of-service/) permit data-based apps, restrict resale, apply per-domain conditions and disclaim completeness. Photo/logo permissions remain the customer's responsibility. Trial requires a card and cancellation to avoid billing; none started. Attribution, retention after termination and Project GM's specific distribution/export use need written clarification.

Current incremental spend: zero. Official-data licensing and any Sofascore arrangement: unquoted. No purchase or recurring refresh authorized.

## Identity and model audit

SOURCE PLAYER OBSERVATION != CANONICAL PROJECT GM PLAYER.

Keep `PLY_000001`–`PLY_000030` and all frozen source snapshots unchanged. The 25-versus-30 Police Tero difference is a reconciliation signal, not five confirmed departures. No bulk person-level comparison or roster replacement was performed.

| Future state | Evidence / handling |
|---|---|
| Existing Player reusable | Reviewed provider mapping plus corroborated identity; retain PLY ID |
| New Player | Positive distinct-person evidence and reviewed absence of existing match; allocate new canonical ID only after review |
| Unresolved identity | Missing/contradictory discriminators; retain observation outside resolved canonical roster |
| Possible duplicate | Similar names/transliterations or conflicting provider records; queue, do not merge |
| Conflicting fact | Same reviewed person but different DOB/nationality/position/membership claims; preserve both observations and resolution provenance |

Use provider namespace + player ID, full names/native-script aliases, DOB, nationality, dated club/season evidence and authoritative registration/profile references together. Name, shirt number, photo similarity, club or nationality alone is insufficient. Even stable provider IDs may be corrected or duplicated. Chiangmai-page transliteration variants illustrate why name similarity must not decide identity; no duplicate determination was made.

Existing Player and club-season membership are separate, which can be kept. Local audit identifies missing provider-ID mapping, field-level evidence/conflict history and end-dated membership episodes. Current unique club/season/player representation cannot describe repeated membership episodes cleanly. Current workspace-season metadata should not be fabricated merely to attach public league rosters: ENG-013 shared football seasons/editions and ENG-012 authorized workspaces are different concepts.

Proposed additive design, not implemented: provider identity crosswalk; immutable source observations; field evidence with source URL/provider key, observed/effective/retrieved dates, status and review decision; membership episodes with end date and explicit registration evidence. Keep optional facts null/Unknown. Aliases carry language/provider context. Separate public player facts from internal contracts, staff analysis and authorization memberships. Public Club != authorized Workspace. Historical ENG-006 documentation includes superseded service-credential/default-scope descriptions; current ENG-007/ENG-012 behavior, not those historical passages, is the security baseline.

## Field scope and future availability

ENG-014 core: canonical ID; reviewed names/aliases; source IDs; DOB, nationality, height, foot and factual position when evidenced; resolved club/shared-season membership, shirt number scoped to membership, effective dates/status, registration only when explicitly proven; field-level lineage/conflicts. Photos optional and rights-gated. Do not infer a precise position from an ambiguous source label, or treat missing statistics as zero.

| Candidate field | Ticket bucket | API-Football | Sportmonks | Official / Sofascore limitations |
|---|---|---|---|---|
| Appearances, starts, minutes | ENG-015 evidence candidate | Documented statistics/lineup capability; Thai season sample unverified | Statistics/lineup capability candidate; Thai field coverage unverified | Official match sheets may support derivation; no complete series verified; Sofascore reuse restricted |
| Goals, assists, cards | ENG-015 evidence candidate | Documented capability; per-season flags required | Candidate statistics/events; verify exact fields | Official top-scorer surface is not complete player statistics |
| Ratings | Future Player Performance | Provider rating documented, not an objective canonical fact | Exact Thai availability unverified | Proprietary method; no cross-provider comparability assumed |
| Lineups, substitutions, match events | ENG-015 evidence candidate | Documented capability, fixture coverage varies | Events/lineups advertised; Thai completeness unverified | Match sheets can omit events; no inference from roster alone |
| Player match statistics | ENG-015 bounded evidence; advanced evaluation later | Documented player-match capability | Candidate; exact Thai payload unverified | Coverage often uneven; no verified T3 completeness |
| Team match statistics | ENG-015 evidence candidate | Documented fixture statistics | Candidate fixture statistics | Must bind match/season/source and completeness |
| Trends, scouting scores, advanced metrics, xG, heatmaps, comparisons | Future Player Performance | Not approved; metric-specific evaluation needed | Add-ons/coverage require separate assessment | Analysis must remain distinct from facts |

Evidence: [API-Football official guide](https://www.api-football.com/news/post/how-to-get-started-with-api-football-the-complete-beginners-guide), [Sportmonks product documentation entry](https://www.sportmonks.com/football-api/). These are capability claims, not authenticated Thailand payload validation. ENG-015 is not started. No opponent analysis implemented.

## Image rights

No photos downloaded or imported. Public accessibility, a photo URL, API subscription, attribution or club association does not establish a display/cache/redistribution license. Obtain written rights covering Project GM use, territories, storage, transformations and expiry. Use the existing no-photo treatment for new records until rights are cleared; no UI redesign is proposed.

## Acceptance plan after source approval

Require written authorized-use scope and bounded 2026/27 payload examples across all tiers; quantify null rates, profile/roster currency and ID stability. Review source observations before canonical mapping. Preserve 30-player parity oracle and 17-match ENG-008 hash; test duplicates, aliases, unresolved/conflicting identities, membership episodes and public/workspace isolation. Separate future Provider Gate B must name exact schema/seed/counts and rollback scope. No Source Gate approval alone authorizes provider writes.

## Gate status / blockers

Ready for Founder decision on strategy: YES. Ready for full dataset ingestion/publication: NO.

Blockers: no rights-cleared league-wide feed selected; complete current-season registration coverage unproven; T3 sparse/unstable public evidence; most sampled profile fields unverified; provider-ID longitudinal stability unproven; image rights unresolved; paid Thai payload coverage and exact commercial terms untested. Mahasarakham CC remains unresolved under ENG-013; player membership must not bypass that club-identity decision.

Request approval for official-first source clearance and a separately bounded licensed-provider evaluation (API-Football/Sportmonks), retaining unresolved/partial coverage and excluding Sofascore extraction and unlicensed imagery. No outreach, trial, spending or ingestion is included without an explicit scoped authorization.

Validation for this research-only change: branch/status inspected; documentation-only diff and whitespace checked. Application builds/tests not rerun because no code, configuration, data or migration changed. No provider baseline claim is newly revalidated by this ticket; all canonical artifacts remain unmodified locally.
