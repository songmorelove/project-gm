import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFixtureCatalog,applyPublishedFixture,reportReference} from '../application/matchday-catalog.mjs';
const root=new URL('../',import.meta.url);
const json=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const source=readFileSync(new URL('application/match-report.ts',root),'utf8');
const reports=[...source.matchAll(/import \w+ from '(\.\.\/data-staging\/[^']+\.json)'/g)].map(m=>json(m[1].slice(3)));
const matches=json('data-staging/thai-league-2/2026-27/matches-normalized.json').matches;
const report=reports.find(r=>r.sourceMatchNumber===3);

test('all 306 snapshot anchors stay unique, with exactly 35 approved report bindings and no invented event IDs',()=>{
 const before=JSON.stringify(matches),catalog=createFixtureCatalog(matches,reports);
 assert.equal(catalog.length,306);assert.equal(new Set(catalog.map(m=>m.fixtureKey)).size,306);
 assert.equal(catalog.filter(m=>m.sourceReference).length,35);
 assert.ok(catalog.every(m=>!('eventId' in m)));assert.equal(JSON.stringify(matches),before);
 assert.equal(catalog.filter(m=>!m.sourceReference).length,271);
});
test('ambiguous fixtures, duplicate reports, changed baseline and cross-season binding fail closed',()=>{
 assert.throws(()=>createFixtureCatalog([...matches,matches[0]],reports));
 assert.throws(()=>createFixtureCatalog(matches,[report,report]));
 assert.throws(()=>createFixtureCatalog(matches,[{...report,date:'2099-01-01'}]));
 assert.throws(()=>createFixtureCatalog(matches,[{...report,season:'2025/26'}]));
 const duplicate=matches.find(m=>m.home===report.home&&m.away===report.away&&m.date===report.date);
 assert.throws(()=>createFixtureCatalog([...matches,{...duplicate,round:99}],[report]));
});
test('correction retains snapshot/reference identity, does not duplicate matches and preserves unrelated fixtures',()=>{
 const base=createFixtureCatalog(matches,reports),r={...report,date:'2026-10-10',venue:null,kickoff:null};
 const next=applyPublishedFixture(base,r,2),index=base.findIndex(m=>m.sourceReference===reportReference(report));
 assert.equal(next.length,306);assert.equal(next[index].fixtureKey,base[index].fixtureKey);
 assert.equal(next[index].sourceReference,base[index].sourceReference);assert.equal(next[index].date,r.date);
 assert.equal(next[index].venue,null);assert.equal(next[index].kickoffAsDisplayed,'—');assert.equal(next[index].reportRevision,2);
 assert.ok(next.every((m,i)=>i===index||m===base[i]));assert.equal(base[index].date,report.date);
 assert.equal(applyPublishedFixture(next,report,1),next);assert.equal(applyPublishedFixture(next,r,2),next);
});
test('unknown or mismatched reference, duplicate binding and invalid score cannot update the catalog',()=>{
 const base=createFixtureCatalog(matches,reports);
 for(const r of [{...report,sourceMatchNumber:999},{...report,home:'OTHER'},{...report,homeScore:99}])assert.equal(applyPublishedFixture(base,r,2),base);
 const match=base.find(m=>m.sourceReference===reportReference(report)),ambiguous=[...base,match];
 assert.equal(applyPublishedFixture(ambiguous,report,2),ambiguous);
});
test('an explicit separately reviewed binding can resolve a report absent from the archive; no discovery is inferred',()=>{
 const r={...report,sourceMatchNumber:999};
 const fixture={...matches[0],home:r.home,away:r.away,fixtureKey:'TEST_REVIEWED_FIXTURE',sourceReference:reportReference(r),reportRevision:null};
 const result=applyPublishedFixture([fixture],r,1);
 assert.equal(result.length,1);assert.equal(result[0].fixtureKey,fixture.fixtureKey);assert.equal(result[0].awayScore,r.awayScore);
});
