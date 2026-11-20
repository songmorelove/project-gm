/**
 * บอล 7 สี alumni in the Thai League (launch plan, 18 Nov 2026; matching method in the project doc
 * claude/champ7-thai-league-matching-2026-11-17.md).
 *
 * The roll of honour on the competition's own site names each year's best player and top scorer(s). A Thai League
 * player of this season counts as one of them when the Thai first name and surname are exactly the same (spaces
 * ignored) and their date of birth puts them at school age in the award year. That is a strong match but not proof:
 * the page says so and calls it "name match, not confirmed". A changed or differently spelt name is simply not found.
 *
 * Minors are never shown: only players who are 18 or older today are returned, and this year's (still running)
 * competition is not part of the roll of honour at all.
 */
import type {Champ7Data} from './champ7';

export type Champ7Award={year:number;award:'best'|'scorer';name:string;school:string|null;goals:number|null};
/** One registration of a Thai League player this season (league or cup). */
export type LeagueRegistration={nameTh:string|null;dateOfBirth:string|null;club:string;league:'T1'|'T2'|'T3'|'cup';tournament:number;
 /** The player search's row key (league registrations only), to open the player's profile. */
 searchKey:string|null};
export type Champ7Alumnus={name:string;dateOfBirth:string;awards:Champ7Award[];schools:string[];clubs:LeagueRegistration[]};

/** School ages at award time (the competition is for students; tolerant by a year either side). */
const SCHOOL_AGE={min:12,max:20};
export const ADULT=18;

const bare=(s:string)=>s.normalize('NFC').replace(/[\s​ ]+/g,'');

/** Each person named in the roll of honour, one row per award (a shared top-scorer award gives one row each). */
export function awardsOf(champions:Champ7Data['champions']):Champ7Award[]{
 const out:Champ7Award[]=[];
 for(const c of champions)for(const h of c.highlights){
  const award=/ยอดเยี่ยม|best/i.test(h.label)?'best':/ดาวซัลโว|scorer/i.test(h.label)?'scorer':null;if(!award)continue;
  const goals=Number((h.value.match(/จำนวน\s*(\d+)\s*ประตู/)??[])[1])||null;
  const text=h.value.replace(/จำนวน\s*\d+\s*ประตู.*$/,'').trim();
  for(const part of text.split(/\s*(?:,|\sและ\s)\s*/)){
   const m=part.trim().match(/^(.+?)\s*(?:\((.+)\))?$/);if(!m)continue;
   const name=m[1].trim();if(!name||!/\S\s+\S/.test(name))continue;// a first name and a surname
   out.push({year:c.year,award,name,school:m[2]?.trim()||null,goals:award==='scorer'?goals:null});
  }
 }
 return out;
}

/** Whole years of age on a day (YYYY-MM-DD), or null without a date of birth. */
export function ageAt(dateOfBirth:string|null,day:string):number|null{
 if(!dateOfBirth||!/^\d{4}-\d{2}-\d{2}/.test(dateOfBirth))return null;
 const [y,m,d]=dateOfBirth.slice(0,10).split('-').map(Number),[Y,M,D]=day.slice(0,10).split('-').map(Number);
 return Y-y-((M<m||(M===m&&D<d))?1:0);
}

/**
 * Award winners found among this season's registrations: exact Thai name, school age in the award year, and 18 or
 * older today. One entry per person (several awards and clubs gathered), most recent award first.
 */
export function matchAlumni(awards:Champ7Award[],players:LeagueRegistration[],today:string):Champ7Alumnus[]{
 const byName=new Map<string,LeagueRegistration[]>();
 for(const p of players)if(p.nameTh&&p.dateOfBirth){const k=bare(p.nameTh);byName.set(k,[...byName.get(k)??[],p]);}
 const people=new Map<string,Champ7Alumnus>();
 for(const a of awards){
  for(const p of byName.get(bare(a.name))??[]){
   const atAward=ageAt(p.dateOfBirth,`${a.year}-12-31`),now=ageAt(p.dateOfBirth,today);
   if(atAward===null||now===null||atAward<SCHOOL_AGE.min||atAward>SCHOOL_AGE.max||now<ADULT)continue;
   const id=`${bare(a.name)}|${p.dateOfBirth}`;
   const row=people.get(id)??{name:a.name,dateOfBirth:p.dateOfBirth!,awards:[],schools:[],clubs:[]};
   if(!row.awards.some(x=>x.year===a.year&&x.award===a.award))row.awards.push(a);
   if(a.school&&!row.schools.includes(a.school))row.schools.push(a.school);
   if(!row.clubs.some(c=>c.club===p.club&&c.tournament===p.tournament))row.clubs.push(p);
   people.set(id,row);
  }
 }
 const order={T1:1,T2:2,T3:3,cup:4} as const;
 return [...people.values()].map(r=>({...r,awards:[...r.awards].sort((a,b)=>b.year-a.year||(a.award==='best'?-1:1)),
  clubs:[...r.clubs].sort((a,b)=>order[a.league]-order[b.league])}))
  .sort((a,b)=>b.awards[0].year-a.awards[0].year||a.name.localeCompare(b.name,'th'));
}

/** How many different people the roll of honour names (for "16 of 41"). */
export const awardWinners=(awards:Champ7Award[])=>new Set(awards.map(a=>bare(a.name))).size;
