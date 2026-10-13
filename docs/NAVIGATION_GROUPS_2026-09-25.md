# Football department navigation

## Research

- [FM26 recruitment revamp](https://www.footballmanager.com/fm26/features/powered-transferroom-fm26s-recruitment-revamp): consolidates scouting and transfers into Recruitment and links Squad Planner to recruitment needs.
- [Recruitment revamp / FM23](https://www.footballmanager.com/features/recruitment-revamp): connects planning, scouting, agents and recruitment meetings.
- [FM26 interface](https://www.footballmanager.com/fm26/features/fm26s-reimagined-user-interface): uses higher-level destinations with contextual navigation.
- [Youth development](https://www.footballmanager.com/the-dugout/developing-and-maximising-your-youth-intakes-fm26): youth recruitment and development are connected but distinct activities.

## Project GM decision (design inference, not a copy of FM)

| Main destination | Inside |
|---|---|
| Home | Existing overview placeholder |
| Squad | Squad list → player profile |
| Tactics | Existing Line Up and Tactical Board |
| Recruitment | Squad Planner, Scouting, Pipeline |
| Performance | Training, Medical Center, Development Center |
| Matchday | Schedule and its fixture/report views, Competitions |
| Club | Staff, Finances |

Squad and Tactics remain adjacent for the current coaching focus. Recruitment uses the existing pipeline landing route. Squad Planner is discoverable within Recruitment because planning depth precedes finding replacements; factual squad membership and saved tactical plans are unchanged. Development belongs to Performance because its primary task is developing players already within the club, not acquiring them. No academy functionality is being introduced. DEV badges remain on unfinished child pages; Club is DEV because both current children are placeholders.

Only the shared navigation shell and contextual links change. All existing routes, permissions, domain ownership and data remain intact. Player profiles stay nested under Squad. Existing Tactics and Scouting internal tools remain available. This is not a new module or a change to the locked product architecture.
