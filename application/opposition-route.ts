export type OppositionPanel='briefing'|'lineups'|'subs'|'players'|'matches'|'goals';
export type OppositionRoute={
  selectedOpponent:string|null;
  mode:'next'|'explore';
  panel:OppositionPanel;
  matchKey:string|null;
};
export type OppositionRouteUpdate={
  /** Omit to retain the selection; null returns to Next opponent. */
  selectedOpponent?:string|null;
  panel?:OppositionPanel;
  matchKey?:string|null;
};

const panels:readonly string[]=['briefing','lineups','subs','players','matches','goals'];
const panelValue=(value:string|null):OppositionPanel=>panels.includes(value??'')?value as OppositionPanel:'briefing';

/** An empty opponent query is an explicit, invalid Explore selection. */
export function readOppositionRoute(currentUrl:string|URL):OppositionRoute {
  const url=new URL(currentUrl);
  const selectedOpponent=url.searchParams.get('opponent');
  const panel=panelValue(url.searchParams.get('reportTab'));
  return {selectedOpponent,mode:selectedOpponent===null?'next':'explore',panel,
    matchKey:panel==='matches'?url.searchParams.get('reportMatch'):null};
}

/** Build shareable navigation without mutating a URL or browser history. */
export function oppositionUrl(currentUrl:string|URL,update:OppositionRouteUpdate):URL {
  const url=new URL(currentUrl);
  const previous=readOppositionRoute(url);
  const selectedOpponent=update.selectedOpponent===undefined?previous.selectedOpponent:update.selectedOpponent;
  const changed=selectedOpponent!==previous.selectedOpponent;
  const panel=update.panel===undefined?(changed?'briefing':previous.panel):panelValue(update.panel);
  const matchKey=update.matchKey===undefined?(changed?null:previous.matchKey):update.matchKey;
  if(selectedOpponent===null) url.searchParams.delete('opponent');
  else url.searchParams.set('opponent',selectedOpponent);
  if(panel==='briefing') url.searchParams.delete('reportTab');
  else url.searchParams.set('reportTab',panel);
  if(panel==='matches'&&matchKey!==null) url.searchParams.set('reportMatch',matchKey);
  else url.searchParams.delete('reportMatch');
  if(changed){
    url.searchParams.delete('team');
    url.searchParams.delete('opponentPlayer');
  }
  if(panel!=='players') url.searchParams.delete('opponentPlayer');
  url.hash='#opposition';
  return url;
}
