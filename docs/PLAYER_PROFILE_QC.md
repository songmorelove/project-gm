# Player profile QC — 2026-09-21

## Scope
Player profile presentation only. Preserve existing data, source links, and the same zoomable layout across screen sizes. No data ingestion or authentication changes.

## Findings and fixes
- Player actions expanded in normal flow and changed header height. The links now sit in an anchored dropdown.
- The sources heading called the season cutoff “Updated”, implying a player record update timestamp. Changed to “Season reference date”.
- Added explicit keyboard focus outlines and tighter navigation spacing below 480px.

## Verification
- Live desktop inspection at 1440 × 900 before the fixes: profile renders; Player actions opens with both destination links.
- Previous implementation check: mobile 390 × 844 Fit retained the same information layout, with small text that requires zooming to read.
- Post-fix live verification was blocked: the page returned “Access denied”; a reload returned the same state. No authentication bypass was attempted. Browser viewport override was reset.
- Follow-up after user signed in: live desktop 1440 × 900 dropdown visually verified as an overlay. Source disclosure opens and exposes the existing squad/contract source links.
- Mobile 390 × 844: Fit displays 34%; Zoom in displays 44%; Zoom out returns to 34%, preserving the same layout. Text is intentionally small at Fit and requires zoom for comfortable reading.
- Reset zoom returns to 100%. Back to Squad displays the squad table; selecting Chawin Chumthong reopens the correct profile.
- Temporary viewport override reset; profile left open at Fit for the user's normal browser width.
- TypeScript conventional configuration passed after code fixes in the preceding QC pass. No production build or full regression suite was run. Destination workflows behind Player actions and external source pages were not exercised.

## Data limitation

## Header regression follow-up
- Fixed mismatched breakpoint: profile header switched to grid column 1 below 1100px, while the shell retained its sidebar until below 900px. This placed the header inside the narrow rail and caused overlap.
- Header now switches at the same `<900px` boundary as the shell.
- Live screenshot checks at 1000×750, 900×700 and 899×700: header, navigation and profile no longer overlap; Fit shows the bottom source disclosure.

Individual match statistics are not connected. The empty state is intentional; no synthetic match rows or ratings were introduced.
