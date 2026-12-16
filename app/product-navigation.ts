// UX-002: a single product map for desktop, mobile and route ownership.
export const productModules = [
 {id:'home',label:'Home',href:'/home'},
 // Matches of the day across Thai League 1-3 and cups, FotMob-style (8 Dec 2026, owner: "ต้นแบบเราจะเป็น fotmob").
 {id:'scores',label:'Scores',href:'/matches'},
 {id:'squad',label:'Squad',href:'/#squad'},
 {id:'tactics',label:'Line Up',href:'/tactics'},
 {id:'board',label:'Tactical Board',href:'/tactics?view=board'},
 {id:'opposition',label:'Opposition Report',href:'/#opposition'},
 {id:'planner',label:'Squad Planner',href:'/squad-planner'},
 {id:'staff',label:'Staff',href:'/staff',dev:true},
 {id:'training',label:'Training',href:'/training'},
 {id:'medical',label:'Medical Center',href:'/medical',dev:true},
 {id:'schedule',label:'Match calendar',href:'/#calendar'},
 {id:'fixtures',label:'Match results',href:'/#fixtures'},
 {id:'competitions',label:'League & Stats',href:'/#competitions'},
 // Thai clubs in Asia (owner, 22 Nov 2026: "เพิ่ม รายการ asia ที่ทีมไทยไปแข่ง … พวก acl"): ACL Elite, ACL Two, Shopee Cup.
 {id:'asia',label:'Asia',href:'/asia'},
 // ทีมชาติไทย (owner, 28 Nov 2026: "ขอหน้าทีมชาติไทยทีครับ เป็นปุ่มเพิ่มมาอีกปุ่ม"): the senior team and the U-23s.
 {id:'thailand',label:'Thailand national team',href:'/thailand'},
 {id:'players',label:'Player search',href:'/#players'},
 // หาทีม / นักเตะหาทีม (16 Dec 2026, owner): footballers leave a profile, clubs browse them (/find-team is the form).
 {id:'seeking',label:'Players seeking a team',href:'/players-seeking'},
 {id:'coaches',label:'Coaches',href:'/coaches'},
 {id:'transfers',label:'Transfers',href:'/transfers'},
 {id:'scouting',label:'Scouting',href:'/scouting'},
 {id:'recruitment',label:'Recruitment',href:'/scouting?view=Pipeline'},
 {id:'finances',label:'Finances',href:'/finances',dev:true},
 {id:'development',label:'Development Center',href:'/development',dev:true},
 {id:'data',label:'Data status',href:'/data-status'},
 {id:'plan',label:'90-day plan',href:'/plan'},
 {id:'about',label:'About',href:'/about'},
 // Membership (9 Nov 2026, dev only): account, free trial and passes. Not in the menus; the club-bar chip opens it.
 {id:'member',label:'Membership',href:'/member'},
 // บอล 7 สี (16 Nov 2026): the schools competition. First a button of its own in the club bar ("อีกปุ่มแยกมาเลย"),
 // then in the main menu like the other sections (owner 04:32: "เอามาอยู่ bar เหมือนอันอื่น"), last in the row.
 {id:'champ7',label:'Schools 7-a-side',href:'/champ7'},
 // สร้างทีมในฝัน (16 Nov 2026, owner: "ปุ่มเพิ่ม … กดไปเป็นสร้างทีมในฝัน … คอนเทนต์เสิร์ฟแฟนบอล"): last in the menu.
 {id:'dream',label:'Dream team',href:'/dream-team'},
] as const;
export type ProductModuleId=typeof productModules[number]['id'];
type NavigationGroup={label:string;/** Short label for the phone tab bar. */short?:string;primary:ProductModuleId;members:readonly ProductModuleId[]};
// Presentation navigation only: parked URLs, permissions and domain data stay unchanged.
export const navigationGroups:readonly NavigationGroup[]=[
 {label:'Home',primary:'home',members:['home']},
 {label:'Scores',primary:'scores',members:['scores']},
 {label:'Squad',primary:'squad',members:['squad']},
 {label:'Line Up',primary:'tactics',members:['tactics']},
 {label:'Tactical Board',short:'Board',primary:'board',members:['board']},
 {label:'Opposition Report',short:'Opponent',primary:'opposition',members:['opposition']},
 {label:'Match calendar',short:'Calendar',primary:'schedule',members:['schedule']},
 {label:'Match results',short:'Results',primary:'fixtures',members:['fixtures']},
 {label:'League & Stats',short:'League',primary:'competitions',members:['competitions']},
 {label:'Asia',short:'Asia',primary:'asia',members:['asia']},
 {label:'Thailand national team',short:'Thailand',primary:'thailand',members:['thailand']},
 {label:'Player search',short:'Players',primary:'players',members:['players']},
 {label:'Players seeking a team',short:'Seeking',primary:'seeking',members:['seeking']},
 // Owner, 3 Nov 2026: "โค้ชผมขอ tab ขึ้นมาเลย" — head coaches get their own tab.
 {label:'Coaches',short:'Coaches',primary:'coaches',members:['coaches']},
 {label:'Transfers',short:'Transfers',primary:'transfers',members:['transfers']},
 {label:'Schools 7-a-side',short:'School 7s',primary:'champ7',members:['champ7']},
 {label:'Dream team',short:'Dream XI',primary:'dream',members:['dream']},
];
const parkedNavigationGroups:readonly NavigationGroup[]=[
 {label:'Data status',primary:'data',members:['data']},
 {label:'90-day plan',primary:'plan',members:['plan']},
 {label:'About',primary:'about',members:['about']},
 {label:'Membership',primary:'member',members:['member']},
 {label:'Recruitment',primary:'recruitment',members:['planner','scouting','recruitment']},
 {label:'Performance',primary:'training',members:['training','medical','development']},
 {label:'Club',primary:'staff',members:['staff','finances']},
];
export function navigationGroupForModule(current:ProductModuleId):NavigationGroup {
 return navigationGroups.find(g=>g.members.includes(current))
  ??parkedNavigationGroups.find(g=>g.members.includes(current))
  ??{label:productModules.find(m=>m.id===current)?.label??current,primary:current,members:[current]};
}
export function usesMatchdayHubNavigation(location:string):boolean {
 const u=new URL(location||'/', 'http://local.invalid');
 return u.pathname==='/'&&['#calendar','#fixtures','#competitions'].includes(u.hash);
}
export function activeProductModule(location:string):ProductModuleId {
 const u=new URL(location||'/', 'http://local.invalid');
 if(u.pathname==='/squad-planner'||u.hash==='#squad-planner'||u.hash==='#squad-depth')return 'planner';
 if(u.pathname==='/scouting')return u.searchParams.get('view')==='Pipeline'||u.searchParams.get('view')==='Recruitment'?'recruitment':'scouting';
 // One team page (4 Nov): its tabs live on two addresses; `via` keeps the menu on the section the team was opened from.
 if(u.hash==='#opposition'&&u.searchParams.get('via')==='competitions')return 'competitions';
 if(u.hash==='#competitions'&&u.searchParams.has('team')&&u.searchParams.get('via')==='opposition')return 'opposition';
 if(u.pathname==='/opponents'||u.pathname==='/brief'||u.hash==='#opposition')return 'opposition';
 if(u.hash==='#fixtures'||u.pathname==='/match-report')return 'fixtures';
 if(u.pathname.startsWith('/matches/')||u.pathname.startsWith('/schedule')||u.hash==='#calendar')return 'schedule';
 if(u.hash==='#competitions')return 'competitions';
 if(u.hash==='#players')return 'players';
 if(u.pathname==='/find-team')return 'seeking';
 if(u.hash==='#tactics')return 'tactics';
 if(u.pathname==='/tactics')return u.searchParams.get('view')==='board'?'board':'tactics';
 return productModules.find(m=>m.href===u.pathname)?.id??'squad';
}
export const futureModules={
 home:{title:'Home',purpose:'Future Football Department overview and command centre. Club information may become part of Home.'},
 staff:{title:'Staff',purpose:'Future football-department staff structure and personnel workspace.'},
 medical:{title:'Medical Center',purpose:'Future availability, medical and rehabilitation workspace.'},
 finances:{title:'Finances',purpose:'Future football-department financial planning and budget context. Payroll and accounting are not included.'},
 development:{title:'Development Center',purpose:'Future youth and player development and progression workspace.'},
 'match-reports':{title:'Match Reports',purpose:'Future post-match reporting within Schedule. Match preparation and opponent reports remain separate existing capabilities.'},
};
