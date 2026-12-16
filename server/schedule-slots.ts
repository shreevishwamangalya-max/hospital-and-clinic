// All times are local clinic times in IST. Afternoon sessions start their own slot grid.
export type ClinicDay={opens_at:string;closes_at:string;slot_minutes:number;closed?:number;break_start?:string|null;break_end?:string|null};
export const at=(day:string,t:string)=>new Date(day+'T'+t+':00+05:30').toISOString();
export function validSessions(s:{opens_at:string;closes_at:string;slot_minutes:number;closed?:boolean;break_start?:string|null;break_end?:string|null}){
 if(s.closed)return !s.break_start&&!s.break_end;
 if(s.opens_at>=s.closes_at||!!s.break_start!==!!s.break_end)return false;
 const mins=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
 const ranges=s.break_start&&s.break_end?[[s.opens_at,s.break_start],[s.break_end,s.closes_at]]:[[s.opens_at,s.closes_at]];
 return (!s.break_start||s.opens_at<s.break_start&&s.break_start<s.break_end!&&s.break_end!<s.closes_at)&&ranges.every(([a,b])=>mins(b)-mins(a)>=s.slot_minutes);
}
export function sessions(s:ClinicDay,day:string):[number,number][]{
 if(s.closed)return [];
 return (s.break_start&&s.break_end?[[s.opens_at,s.break_start],[s.break_end,s.closes_at]]:[[s.opens_at,s.closes_at]]).map(([a,b])=>[+new Date(at(day,a)),+new Date(at(day,b))]);
}
export function slotEnd(s:ClinicDay|null,start:string,day:string){if(!s)return null;const ms=+new Date(start),step=s.slot_minutes*60000;return sessions(s,day).some(([begin,end])=>ms>=begin&&ms+step<=end&&(ms-begin)%step===0)?new Date(ms+step).toISOString():null}
export function openSlots(s:ClinicDay,day:string,busy:{starts_at:string;ends_at:string}[],after:number){
 const out:{starts_at:string;ends_at:string}[]=[],step=s.slot_minutes*60000;
 for(const [begin,end] of sessions(s,day))for(let t=begin;t+step<=end;t+=step){const starts_at=new Date(t).toISOString(),ends_at=new Date(t+step).toISOString();if(t>=after&&!busy.some(b=>b.starts_at<ends_at&&b.ends_at>starts_at))out.push({starts_at,ends_at})}
 return out;
}
