// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {afterEach,expect,it,vi} from 'vitest';
import {ChatThread} from './Chat';
import {readChatDraft,writeChatDraft} from '../lib/chatDrafts';
const state=vi.hoisted(()=>({send:vi.fn()}));
vi.mock('@/contexts/LanguageContext',async importOriginal=>({...await importOriginal<typeof import('@/contexts/LanguageContext')>(),useLanguage:()=>({language:'en',t:(key:string)=>key})}));
vi.mock('@/lib/trpc',()=>{
 const make=(path:string[]):any=>new Proxy({}, {get:(_,prop)=>{
  if(typeof prop!=='string') return undefined;
  const name=path.join('.');
  if(prop==='queryOptions') return (input:unknown)=>({queryKey:[path,input],queryFn:async()=>null,enabled:false, ...(name==='chat.thread'?{initialData:{kind:'direct',person:{id:3,displayName:'Fixture',avatarUrl:''},pins:[],canPin:false,canSend:true,lastRead:0,reads:[],muted:false}}:{})});
  if(prop==='infiniteQueryOptions') return (input:unknown,options:object)=>({queryKey:[path,input],queryFn:async()=>({messages:[],nextCursor:null}),initialPageParam:null,initialData:{pages:[{messages:[],nextCursor:null}],pageParams:[null]},enabled:false,...options});
  if(prop==='infiniteQueryKey') return (input:unknown)=>[path,input];
  if(prop==='queryFilter'||prop==='pathFilter') return (input:unknown)=>({queryKey:[path,input]});
  if(prop==='mutationOptions') return (options:object)=>({mutationKey:path,mutationFn:name==='chat.send'?state.send:async()=>({}),...options});
  return make([...path,prop]);
 }});
 const trpc=make([]);return{useTRPC:()=>trpc};
});
const meKey=[['cfopAccount','me'],undefined];
const client=()=>new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const setAccount=(q:QueryClient,id:number|null)=>act(()=>{q.setQueryData(meKey,id===null?null:{id});});
const draw=(q:QueryClient,conversationId:number)=>render(<QueryClientProvider client={q}><ChatThread conversationId={conversationId} live={true} popup/></QueryClientProvider>);
const textbox=()=>screen.getByRole('textbox',{name:'chat.composer.label'});
afterEach(()=>{cleanup();localStorage.clear();});
it('does not transfer draft between accounts in same mounted conversation',async()=>{
 const q=client(); writeChatDraft(131,191,{text:'A private draft',mentions:[]}); writeChatDraft(132,191,{text:'B own draft',mentions:[]});
 setAccount(q,131); draw(q,191); expect(textbox()).toHaveValue('A private draft');
 fireEvent.change(textbox(),{target:{value:'A updated draft'}});
 expect(readChatDraft(131,191).text).toBe('A updated draft');
 setAccount(q,132); await waitFor(()=>expect(textbox()).toHaveValue('B own draft'));
 expect(readChatDraft(132,191).text).toBe('B own draft');
 setAccount(q,131); await waitFor(()=>expect(textbox()).toHaveValue('A updated draft'));
 q.clear();
});
it('restores saved draft if account is initially unresolved',async()=>{
 const q=client(); writeChatDraft(133,192,{text:'Saved draft',mentions:[]}); draw(q,192);
 setAccount(q,133); await waitFor(()=>expect(textbox()).toHaveValue('Saved draft'));
 expect(readChatDraft(133,192).text).toBe('Saved draft'); q.clear();
});
it('late send success only clears its original account draft',async()=>{
 const q=client(); writeChatDraft(134,193,{text:'A sending',mentions:[]}); writeChatDraft(135,193,{text:'B not sent',mentions:[]});
 let resolve!:()=>void;state.send.mockClear();state.send.mockImplementationOnce(()=>new Promise<void>(r=>{resolve=r;}));
 setAccount(q,134);draw(q,193);fireEvent.click(screen.getByRole('button',{name:'chat.composer.send'}));
 await waitFor(()=>expect(state.send).toHaveBeenCalledTimes(1));
 setAccount(q,135); await waitFor(()=>expect(textbox()).toHaveValue('B not sent'));
 await act(async()=>{resolve();}); await waitFor(()=>expect(readChatDraft(134,193).text).toBe(''));
 expect(textbox()).toHaveValue('B not sent'); expect(readChatDraft(135,193).text).toBe('B not sent'); q.clear();
});
