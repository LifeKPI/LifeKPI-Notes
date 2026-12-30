export const useToasts=()=>({addToast:(kind:string,message:string)=>{if(kind==="error")window.alert(message)}})
