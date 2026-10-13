import artifact from './published-roster-artifact.json' with {type:'json'};
import pattaya from '../data-staging/thai-league-2/2026-27/pattaya-players.json' with {type:'json'};
import phrae from '../data-staging/thai-league-2/2026-27/phrae-players.json' with {type:'json'};
import tero from '../data-staging/thai-league-2/2026-27/next-tero-roster-observation.json' with {type:'json'};
import {createRosterIdentityReader} from './roster-identity-reader.mjs';

const datasets={'pattaya-players.json':pattaya,'phrae-players.json':phrae,'next-tero-roster-observation.json':tero};
const readers=artifact.snapshots.map(snapshot=>createRosterIdentityReader({...snapshot,dataset:datasets[snapshot.file]}));

export function getPublishedRosterIdentity(club,player){
 for(const reader of readers){
  const identity=reader.resolve(club,player);
  if(identity)return identity;
 }
 return null;
}
