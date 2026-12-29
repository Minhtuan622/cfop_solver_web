// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { GroupEvents } from "./GroupEvents";

const state = vi.hoisted(() => ({ going: false, rosterReads: 0 }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", t: (key: string) => key }) }));
vi.mock("@/lib/trpc", () => ({ useTRPC: () => ({ groups: {
  events: {
    queryOptions: (_input: unknown, options: object) => ({
      ...options, queryKey: ["events",5], queryFn: async () => [{
        id:11,title:"Practice",place:"Club",startsAt:new Date("2027-01-01T12:00:00Z"),
        going:state.going,goingCount:state.going?2:1,canEdit:false,canDelete:false,
      }],
    }),
    queryFilter: () => ({ queryKey: ["events",5] }),
  },
  eventGoing: {
    queryOptions: (_input: unknown, options: object) => ({
      ...options, queryKey: ["going",11], queryFn: async () => {
        state.rosterReads++;
        return {people:[{id:1,displayName:"Host",avatarUrl:null},...(state.going?[{id:2,displayName:"Current member",avatarUrl:null}]:[])],total:state.going?2:1};
      },
    }),
    queryFilter: ({eventId}:{eventId:number})=>({queryKey:["going",eventId]}),
  },
  rsvp: { mutationOptions: (options: object) => ({
    ...options, mutationFn: async ({going}:{eventId:number,going:boolean}) => {
      state.going=going; return {going,goingCount:going?2:1};
    },
  }) },
  deleteEvent: { mutationOptions: (options: object) => options },
}}) }));
vi.mock("@/components/ui/StudioDialog", () => {
  const Box=({children}:{children?:ReactNode})=><div>{children}</div>;
  return {Dialog:({children,onOpenChange,open}:{children?:ReactNode,onOpenChange:(open:boolean)=>void,open:boolean})=>open?<div role="dialog">{children}<button onClick={()=>onOpenChange(false)}>Close Roster</button></div>:null,
    DialogContent:Box,DialogDescription:Box,DialogFooter:Box,DialogHeader:Box,DialogTitle:Box};
});
afterEach(cleanup);

it("refreshes the actual attendee roster when joining and cancelling", async () => {
  state.going=false;
  state.rosterReads=0;
  const client = new QueryClient({defaultOptions:{queries:{retry:false}}});
  client.setQueryData(["going",12],{people:[{id:3,displayName:"Other event",avatarUrl:null}],total:1});
  render(<QueryClientProvider client={client}><GroupEvents groupId={5} groupName="Club" member/></QueryClientProvider>);
  const open=async()=>{fireEvent.click(await screen.findByRole("button",{name:"groups.events.going"})); await screen.findByText("Host");};
  const close=()=>fireEvent.click(screen.getByRole("button",{name:"Close Roster"}));
  await open();
  expect(screen.queryByText("Current member")).toBeNull();
  close();
  fireEvent.click(screen.getByRole("button",{name:"groups.events.join"}));
  const joined=await screen.findByRole("button",{name:"groups.events.joined"});
  await waitFor(()=>expect((joined as HTMLButtonElement).disabled).toBe(false));
  expect(state.rosterReads).toBe(1); // No background request for a closed roster.
  await open();
  await screen.findByText("Current member");
  expect(state.rosterReads).toBe(2);
  close();
  fireEvent.click(joined);
  const join=await screen.findByRole("button",{name:"groups.events.join"});
  await waitFor(()=>expect((join as HTMLButtonElement).disabled).toBe(false));
  expect(state.rosterReads).toBe(2);
  await open();
  await waitFor(()=>expect(screen.queryByText("Current member")).toBeNull());
  expect(state.rosterReads).toBe(3);
  expect(client.getQueryState(["going",12])?.isInvalidated).toBe(false);
  client.clear();
});
