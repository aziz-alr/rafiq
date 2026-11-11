// Time helpers. A «day» may start later than midnight (setting «يومي يبدأ الساعة…»), so that a wird
// recited after midnight still belongs to the evening it continues. Default 0 = midnight.
export const DAY=86400000;
let dayStartHour=0;
export function setDayStart(h){dayStartHour=Number.isInteger(h)&&h>=0&&h<=12?h:0;}
export const getDayStart=()=>dayStartHour;
// start of the (logical) day that contains ts, as a timestamp
export const startOfDay=(ts=Date.now())=>{const d=new Date(ts-dayStartHour*3600000);d.setHours(dayStartHour,0,0,0);return d.getTime();};
export const dayGap=(a,b)=>Math.round((startOfDay(a)-startOfDay(b))/DAY);
