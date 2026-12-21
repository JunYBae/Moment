import { getLanguage } from '../../shared/i18n.mjs';
// Korean civil calendar. Movable holidays use the Korean lunar calendar in ICU.
const cache = new Map();
const lunar = new Intl.DateTimeFormat('en-u-ca-dangi',{month:'numeric',day:'numeric',timeZone:'Asia/Seoul'});
function yearMap(y) {
  const days = new Map(), replacements = [];
  const add = (date,label,rule=false)=>{
    const day=new Date(date+'T00:00:00Z').getUTCDay();
    if(rule && (day===0 || (rule!== 'family' && day===6) || days.has(date))) replacements.push(date);
    days.set(date,days.has(date)?days.get(date)+' · '+label:label);
  };
  const fixed={'01-01':'신정','03-01':'삼일절','05-05':'어린이날','06-06':'현충일','08-15':'광복절','10-03':'개천절','10-09':'한글날','12-25':'성탄절'};
  if(y>=2026) Object.assign(fixed,{'05-01':'노동절','07-17':'제헌절'});
  for(const [md,label] of Object.entries(fixed)) add(y+'-'+md,label,md==='05-05'||(md==='12-25'?y>=2023:y>=2021&&!['01-01','06-06'].includes(md)));
  if(y===2026) add('2026-06-03','지방선거');
  const day=86400000, key=t=>new Date(t).toISOString().slice(0,10);
  for(let t=Date.UTC(y,0,15);t<Date.UTC(y,9,15);t+=day){
    const parts=lunar.formatToParts(t);
    const md=['month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('/');
    if(md==='4/8') add(key(t),'부처님오신날',y>=2023);
    if(md==='1/1'||md==='8/15') for(const i of [-1,0,1]) add(key(t+i*day),(md==='1/1'?'설날':'추석')+(i?' 연휴':''),'family');
  }
  for(const date of new Set(replacements)){
    let t=Date.parse(date);
    do {t+=day;} while(days.has(key(t)) || [0,6].includes(new Date(t).getUTCDay()));
    add(key(t),'대체공휴일');
  }
  cache.set(y,days);
  return days;
}
export function holiday(date){
  if (getLanguage() !== 'ko') return undefined;
  const y=Number(date.slice(0,4));
  return (cache.get(y)||yearMap(y)).get(date);
}
