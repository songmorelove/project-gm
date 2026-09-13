import React from 'react';
import {futureModules} from './product-navigation';
export function FutureModulePlaceholder({module}:{module:keyof typeof futureModules}){
 const item=futureModules[module];
 return <main className="gm-future"><span className="dev-badge">DEV</span><h1>{item.title}</h1><p>{item.purpose}</p><p>This workspace is planned, not implemented. No records or metrics are shown.</p></main>;
}
