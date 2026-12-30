import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import type { Note, Category } from "../types/notes"
import { generateUniqueNoteTitle, isTitleEmpty } from "../utils/noteTitleUtils"
import { useLanguage } from "../i18n"
type Store = { notes: Note[]; categories: Category[] }
const KEY = "lifekpi-free-notes-v1"
const empty: Store = { notes: [], categories: [] }
function read(): Store { const raw=localStorage.getItem(KEY); if (!raw) return empty; const data=JSON.parse(raw); if (!Array.isArray(data.notes) || !Array.isArray(data.categories)) throw new Error("Не удалось прочитать заметки в браузере"); return data }
const Context=createContext<any>(null)
export function NotesProvider({children}:{children:ReactNode}) {
 const { t } = useLanguage()
 const [error,setError]=useState<Error|null>(null); const [store,setStore]=useState<Store>(()=>{try{return read()}catch{return empty}}); const ref=useRef(store)
 useEffect(()=>{try{read()}catch(e){setError(e as Error)}; const sync=(e:StorageEvent)=>{if(e.key===KEY){try{const next=read();ref.current=next;setStore(next);setError(null)}catch(err){setError(err as Error)}}};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[])
 const commit=(fn:(s:Store)=>Store)=>{try {const next=fn(read()); localStorage.setItem(KEY,JSON.stringify(next));ref.current=next;setStore(next);setError(null)}catch(e){setError(e as Error);throw e}}
 const now=()=>new Date().toISOString(); const patch=async(id:string,changes:Partial<Note>)=>commit(s=>({...s,notes:s.notes.map(n=>n.id===id?{...n,...changes,updatedAt:now()}:n)}));
 const api={...store,loading:false,error,
  addNote:async(data:any)=>commit(s=>{const time=now();const title=isTitleEmpty(data.title)?generateUniqueNoteTitle(s.notes,t("Без названия")):data.title;return {...s,notes:[...s.notes,{...data,title,id:crypto.randomUUID(),userId:"local-only",deleted:false,createdAt:time,updatedAt:time}]} }),
  updateNote:async(id:string,data:Partial<Note>)=>commit(s=>{const title=data.title!==undefined&&isTitleEmpty(data.title)?generateUniqueNoteTitle(s.notes,t("Без названия"),id):data.title;return {...s,notes:s.notes.map(n=>n.id===id?{...n,...data,...(title!==undefined?{title}:{}),updatedAt:now()}:n)}}),
  deleteNote:async(id:string)=>patch(id,{deleted:true,deletedAt:now()}),restoreNote:async(id:string)=>patch(id,{deleted:false,deletedAt:undefined}),permanentlyDeleteNote:async(id:string)=>commit(s=>({...s,notes:s.notes.filter(n=>n.id!==id)})),
  archiveNote:async(id:string)=>patch(id,{archived:true}),unarchiveNote:async(id:string)=>patch(id,{archived:false}),togglePin:async(id:string)=>commit(s=>({...s,notes:s.notes.map(n=>n.id===id?{...n,pinned:!n.pinned,updatedAt:now()}:n)})),
  duplicateNote:async(id:string)=>commit(s=>{const n=s.notes.find(n=>n.id===id);if(!n)return s;const time=now();return {...s,notes:[...s.notes,{...n,id:crypto.randomUUID(),title:`${n.title} (${t('копия')})`,pinned:false,archived:false,deleted:false,createdAt:time,updatedAt:time}]}}),
  getDeletedNotes:()=>store.notes.filter(n=>n.deleted),getNonDeletedNotes:()=>store.notes.filter(n=>!n.deleted),getArchivedNotes:()=>store.notes.filter(n=>n.archived&&!n.deleted),
  addCategory:async(data:any)=>commit(s=>{const time=now();return {...s,categories:[...s.categories,{...data,id:crypto.randomUUID(),userId:"local-only",createdAt:time,updatedAt:time}]}}),
  updateCategory:async(id:string,data:Partial<Category>)=>commit(s=>{const old=s.categories.find(c=>c.id===id);return {...s,categories:s.categories.map(c=>c.id===id?{...c,...data,updatedAt:now()}:c),notes:old&&data.name&&old.name!==data.name?s.notes.map(n=>n.category===old.name?{...n,category:data.name!,updatedAt:now()}:n):s.notes}}),
  deleteCategory:async(id:string)=>commit(s=>{const old=s.categories.find(c=>c.id===id);return {...s,categories:s.categories.filter(c=>c.id!==id),notes:old?s.notes.map(n=>n.category===old.name?{...n,category:"Общее",updatedAt:now()}:n):s.notes}}),
  reorderCategories:async(ids:string[])=>commit(s=>({...s,categories:s.categories.map(c=>ids.includes(c.id)?{...c,order:ids.indexOf(c.id)}:c)}))
 }; return <Context.Provider value={api}>{children}</Context.Provider>
}
export function useNotes(){const v=useContext(Context);if(!v)throw new Error("NotesProvider missing");return v}
