import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { FeedComposer } from "./FeedList";

const mocks=vi.hoisted(()=>({me:vi.fn(),mutate:vi.fn(),privacy:vi.fn()}));
vi.mock("@/lib/trpc",async()=>(await import("@/test/trpcMock")).trpcModule({
  cfopAccount:{me:{useQuery:mocks.me}},
  feed:{create:{useMutation:()=>({mutate:mocks.mutate,isPending:false})},
    tagSuggest:{useQuery:()=>({data:[]})},mentionCandidates:{useQuery:()=>({data:[]})}},
  social:{privacy:{useQuery:mocks.privacy}},
  chat:{mentionCandidates:{useQuery:()=>({data:[]})}},
}));
vi.mock("@tanstack/react-query",async importOriginal=>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);
const tag="wca_c__test2027";
const renderComposer=(competitionId?:string)=>
  render(<LanguageProvider><FeedComposer topicTag={tag} competitionId={competitionId}/></LanguageProvider>);
beforeEach(()=>{
  vi.resetAllMocks();localStorage.clear();
  mocks.me.mockReturnValue({data:{id:7,displayName:"Fixture"}});
  mocks.privacy.mockReturnValue({data:undefined});
});
afterEach(cleanup);

describe("confirmed WCA topic composer",()=>{
  it("does not post automatically and submits the exact tag only after voluntary text and submit",()=>{
    renderComposer("Test2027");
    expect(mocks.mutate).not.toHaveBeenCalled();
    const input=screen.getByRole("textbox",{name:/Viết bài mới|Write a new post/});
    fireEvent.focus(input);
    expect(screen.getByRole("button",{name:/^(Đăng|Post)$/})).toBeDisabled();
    fireEvent.change(input,{target:{value:"Fixture question"}});
    expect(mocks.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:/^(Đăng|Post)$/}));
    expect(mocks.mutate).toHaveBeenCalledWith(expect.objectContaining({text:`#${tag} Fixture question`,groupId:null}));
  });
  it("unconfirmed or mismatched topic cannot mount the composer",()=>{
    renderComposer("test2027");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });
  it("reads only the signed-in account's topic draft",()=>{
    localStorage.setItem(`cfop-feed-draft:7:topic:${tag}`,JSON.stringify({text:"My fixture draft",mentions:[]}));
    renderComposer("Test2027");
    expect(screen.getByRole("textbox")).toHaveValue("My fixture draft");
    cleanup();
    mocks.me.mockReturnValue({data:{id:8,displayName:"Other fixture"}});
    renderComposer("Test2027");
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(mocks.mutate).not.toHaveBeenCalled();
  });
});
