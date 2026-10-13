import test from 'node:test';
import assert from 'node:assert/strict';
import {isResultPending,isFixtureUpcoming,fixtureStatusLabel,bangkokToday} from '../application/matchday-fixture-state.mjs';

const past={date:'2026-10-10',homeScore:null,awayScore:null,kickoffAsDisplayed:'18:30',eventStatus:'SCHEDULED'};
test('a dated fixture in the past without an official score is Result pending, never upcoming',()=>{
 assert.equal(isResultPending(past,'2026-10-14'),true);
 assert.equal(isFixtureUpcoming(past,'2026-10-14'),false);
 assert.equal(fixtureStatusLabel(past,'2026-10-14'),'Result pending');
});
test('same-day and future fixtures stay upcoming; results and cancellations keep their labels',()=>{
 assert.equal(isFixtureUpcoming({...past,date:'2026-10-14'},'2026-10-14'),true);
 assert.equal(fixtureStatusLabel({...past,date:'2026-10-17'},'2026-10-14'),'Upcoming');
 assert.equal(fixtureStatusLabel({...past,homeScore:1,awayScore:0,eventStatus:'FINISHED'},'2026-10-14'),'Result');
 assert.equal(fixtureStatusLabel({...past,eventStatus:'CANCELLED'},'2026-10-14'),'Cancelled');
});
test('Array#filter index argument does not change the reference day; Bangkok day is UTC+7',()=>{
 assert.deepEqual([{...past,date:'2999-01-01'}].filter(isFixtureUpcoming).length,1);
 assert.equal(bangkokToday(Date.parse('2026-10-13T17:30:00Z')),'2026-10-14');
});
