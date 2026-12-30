export function cn(...items:any[]):string{return items.flat(Infinity).filter(Boolean).map((v:any)=>typeof v==="object"?Object.keys(v).filter(k=>v[k]).join(" "):String(v)).join(" ")}
