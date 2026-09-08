# Club identity normalization — ENG-013 proposal
Status: partial verified publication and final provider validation APPROVED. The 102 reviewed canonical mappings are published; one Mahasarakham CC observation remains unresolved. The rules and review history below remain applicable. See ENG013_PROVIDER_VALIDATION_RESULT.md for hosted evidence.

Focused review on 2026-09-08: see MAHASARAKHAM_IDENTITY_REVIEW_ENG_013.md and the machine-readable review in supabase/seeds. MSSBT/MSK are display labels, not established stable provider Club IDs. Distinct crest-upload resources and edition selector IDs do not close the identity gap. Mahasarakham remains unresolved; totals stay 103 observations / 102 reconciled / 1 unresolved. No CC alias was attached to CLB_ENG008_014.

## Identity rules
- CLB_POLICE_TERO remains the sole canonical Police Tero identity. All existing membership, Squad, Match, Tactics and plan references stay intact.
- Reuse CLB_ENG008_* opponents only after an evidence-backed crosswalk. Candidate T2 roster size18 does not prove every transliteration maps.
- Club identity is independent of competition, season, division, sponsor or display name.
- Store original Thai source name unchanged; supported English/short names are separate aliases with locale, source and validity. Do not call an English lookup aid an official name.
- Normalize comparison keys with versioned Unicode normalization, trim/collapse whitespace and controlled case-folding. Keep Thai marks; do not transliterate or strip sponsor/geographic tokens automatically.
- Comparison-key collisions are review tasks, not deduplication commands. Do not merge on edit distance.
- External IDs are provider-scoped strings with exact source evidence; changing provider never changes the canonical Club ID.
- Verified name continuity can add dated aliases. Merger, relocation, successor and split assertions require explicit authority; unknown continuity remains unresolved.

## Specific review queue
- Existing Mahasarakham SBT FC versus current source มหาสารคาม ซีซี เอฟซี: unresolved continuity/name discrepancy. Do not rename the existing row or create a duplicate while unresolved.
- Khon Kaen United versus Khon Kaen FC; Chiangmai United versus Chiangmai FC; Chiangrai United versus Chiangrai City; Ayutthaya United versus Ayutthaya PK: potentially distinct participants, never collapse city tokens.
- Any official suspension affects participation/status evidence, not automatic deletion of Club or Project GM memberships.
- Preserve source display names in evidence; new UI projection must not alter the17-match historical opponent labels.

## Future deterministic validation
Review crosswalk columns: canonicalClubId, sourceRecordId, providerNamespace, sourceEntityId(nullable), sourceName, canonicalAlias(nullable), comparisonKeyVersion, decision, reviewer, verifiedAt(nullable), evidenceReference, conflictReason(nullable).

Decisions: confirmed-existing, verified-new, unresolved. Only first two can enter an approved seed. Unknown fields remain null; unresolved entries excluded with count-gap explanation. Idempotent import manifests bind payload hash and exact approved source IDs. No destructive name-based upsert.
