// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GroupEvents } from "./GroupEvents";

function rows() { return [11,12].map(id => ({id,title:`Practice ${id}`,place:"Club",startsAt:new Date("2027-01-01T12:00:00Z"),going:false,goingCount:1,canEdit:false,canDelete:false})); }
const state=vi.hoisted(()=>({read:vi.fn(), download:vi.fn()}));
vi.mock("@/contexts/LanguageContext",()=>({useLanguage:()=>({language:"en",t:(key:string)=>key})}));
vi.mock("@/lib/browserDownload",()=>({downloadFile:state.download}));
vi.mock("@/lib/trpc",()=>({useTRPC:()=>({groups:{
  events:{queryOptions:(_input:unknown,options:object)=>({...options,queryKey:["events",5],queryFn:state.read}),queryFilter:()=>({queryKey:["events",5]})},
  eventGoing:{queryFilter:()=>({queryKey:["going"]})},
  rsvp:{mutationOptions:(options:object)=>options},
  deleteEvent:{mutationOptions:(options:object)=>options},
}})}));
let client:QueryClient;
function mount(path:string, member = true) {
  window.history.replaceState(null,"",path);
  client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  render(<QueryClientProvider client={client}><input aria-label="Other control"/><GroupEvents groupId={5} groupName="Club" member={member}/></QueryClientProvider>);
}
beforeEach(()=>{state.read.mockReset().mockResolvedValue(rows());state.download.mockReset();});
afterEach(()=>{cleanup();client?.clear();window.history.replaceState(null,"","/");});
const row=(id:number)=>screen.getByText(`Practice ${id}`,{exact:true}).closest("li")!;
it("focuses only the exact visible session, then exports its precise calendar URL",async()=>{
  mount("/community/g/5?event=12");
  await screen.findByText("Practice 12");
  await waitFor(()=>expect(document.activeElement).toBe(row(12)));
  expect(document.activeElement).not.toBe(row(11));
  expect(state.read).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(row(12).querySelector('button[aria-haspopup="menu"]')!, {key:"Enter"});
  fireEvent.click(await screen.findByRole("menuitem",{name:"groups.events.addToCalendar"}));
  expect(state.download).toHaveBeenCalledWith("buoi-tap-12.ics","text/calendar;charset=utf-8",expect.stringContaining("/community/g/5?event=12\r\n"));
});
it.each(["999","-1","12.0","12&event=11","9007199254740992",""])("keeps ordinary group focus for missing or invalid event %s",async event=>{
  mount(`/community/g/5${event?"?event="+event:""}`);
  await screen.findByText("Practice 12");
  expect(document.activeElement).not.toBe(row(11));
  expect(document.activeElement).not.toBe(row(12));
  expect(state.read).toHaveBeenCalledTimes(1);
});
it("handles a new exact deep link in the same group without another query", async () => {
  mount("/community/g/5?event=12");
  await screen.findByText("Practice 12");
  await waitFor(() => expect(document.activeElement).toBe(row(12)));
  act(() => window.history.pushState(null, "", "/community/g/5?event=11"));
  await waitFor(() => expect(document.activeElement).toBe(row(11)));
  expect(state.read).toHaveBeenCalledTimes(1);
});
it("does not move focus after the user interacts while the original list is pending",async()=>{
  let resolve!:(value:ReturnType<typeof rows>)=>void;
  state.read.mockImplementation(()=>new Promise(r=>{resolve=r;}));
  mount("/community/g/5?event=12");
  await waitFor(()=>expect(state.read).toHaveBeenCalled());
  const input=screen.getByRole("textbox",{name:"Other control"});
  act(()=>input.focus());
  await act(async()=>resolve(rows()));
  await screen.findByText("Practice 12");
  expect(document.activeElement).toBe(input);
});
it("does not focus a previously missing event after a later authorized refresh",async()=>{
  state.read.mockResolvedValueOnce(rows().slice(0,1));
  mount("/community/g/5?event=12");
  await screen.findByText("Practice 11");
  await act(async()=>{await client.invalidateQueries({queryKey:["events",5]});});
  await screen.findByText("Practice 12");
  expect(document.activeElement).not.toBe(row(12));
});

it("does not report an empty club schedule while the initial request is pending", async () => {
  let resolve!: (value: ReturnType<typeof rows>) => void;
  state.read.mockImplementation(() => new Promise(r => { resolve = r; }));
  mount("/community/g/5");
  await waitFor(() => expect(state.read).toHaveBeenCalledTimes(1));
  expect(screen.queryByText("groups.events.empty")).toBeNull();
  expect(screen.getByText("community.loading")).toBeTruthy();
  await act(async () => resolve([]));
  await screen.findByText("groups.events.empty");
});

it("shows a failed schedule request with retry instead of claiming there are no sessions", async () => {
  state.read.mockRejectedValueOnce(new Error("connection lost"));
  mount("/community/g/5?event=12");
  const retry = await screen.findByRole("button", { name: "common.retry" });
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.queryByText("groups.events.empty")).toBeNull();
  fireEvent.click(retry);
  await screen.findByText("Practice 12");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(state.read).toHaveBeenCalledTimes(2);
});

it("keeps previously loaded sessions visible and displays retry when a refresh fails", async () => {
  mount("/community/g/5");
  await screen.findByText("Practice 12");
  state.read.mockRejectedValueOnce(new Error("connection lost"));
  await act(async () => { await client.invalidateQueries({ queryKey: ["events", 5] }); });
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByText("Practice 12")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "common.retry" }));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(screen.getByText("Practice 12")).toBeTruthy();
});

it("allows a visitor to retry a failed public schedule without offering member actions", async () => {
  state.read.mockRejectedValueOnce(new Error("connection lost"));
  mount("/community/g/5", false);
  fireEvent.click(await screen.findByRole("button", { name: "common.retry" }));
  await screen.findByText("Practice 11");
  expect(screen.queryByRole("button", { name: "groups.events.new" })).toBeNull();
  expect(screen.queryByRole("button", { name: "groups.events.join" })).toBeNull();
});
