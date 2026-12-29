import { act, cleanup, render, screen } from "@testing-library/react";
import { lazy, Suspense, type ComponentType } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Route, Switch, useLocation } from "wouter";
import { ScrollToTop } from "@/components/nav/ScrollToTop";
import { useReadingPosition } from "./readingPosition";

afterEach(cleanup);
const wait = (ms = 30) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });

/** App nhỏ dùng bộ định tuyến thật, có khung cuộn riêng như trên máy tính. */
function open({ personLoaded = true, ready = () => true }: { personLoaded?: boolean; ready?: () => boolean } = {}) {
  window.history.replaceState(null, "", "/list");
  const nav = { go: (_to: string) => undefined as void };
  const Person = lazy(() => new Promise<{ default: ComponentType }>(resolve => { if (personLoaded) resolve({ default: () => <p>person</p> }); }));
  function List() {
    useReadingPosition(window.location.pathname, ready());
    return <p>list</p>;
  }
  function Shell() {
    const [, setLocation] = useLocation();
    nav.go = to => setLocation(to);
    return (
      <main data-page-scroll style={{ overflowY: "auto" }}>
        <ScrollToTop />
        <Suspense fallback={<p>loading</p>}>
          <Switch><Route path="/list" component={List} /><Route path="/person" component={Person} /></Switch>
        </Suspense>
      </main>
    );
  }
  const view = render(<Shell />);
  const main = document.querySelector("main")!;
  const box = { top: 0 };
  Object.defineProperty(main, "scrollTop", { get: () => box.top });
  main.scrollTo = ((options: ScrollToOptions) => { box.top = options.top ?? 0; main.dispatchEvent(new Event("scroll")); }) as typeof main.scrollTo;
  const readTo = (top: number) => { box.top = top; main.dispatchEvent(new Event("scroll")); };
  const go = (to: string) => act(() => { document.body.click(); nav.go(to); });
  return { box, readTo, go, rerender: () => act(() => view.rerender(<Shell />)) };
}

describe("chỗ đang đọc", () => {
  it.each([true, false])("Quay lại thì về đúng chỗ cũ (trang kia tải xong: %s)", async personLoaded => {
    const app = open({ personLoaded });
    app.readTo(990);
    app.go("/person");
    await wait();
    expect(screen.getByText(personLoaded ? "person" : "loading")).toBeTruthy();
    expect(app.box.top).toBe(0);
    window.history.back();
    await wait(80);
    expect(screen.getByText("list")).toBeTruthy();
    expect(app.box.top).toBe(990);
  });

  it("mở lại bằng liên kết thì bắt đầu từ đầu trang", async () => {
    const app = open();
    app.readTo(990);
    app.go("/person");
    await wait();
    app.go("/list");
    await wait(80);
    expect(app.box.top).toBe(0);
  });

  it("chờ danh sách có bài mới cuộn, và thôi ngay khi người dùng tự cuộn", async () => {
    let ready = true;
    const app = open({ ready: () => ready });
    app.readTo(400);
    app.go("/person");
    await wait();
    ready = false;
    window.history.back();
    await wait(80);
    expect(app.box.top).toBe(0);
    window.dispatchEvent(new Event("wheel"));
    ready = true;
    app.rerender();
    await wait(80);
    expect(app.box.top).toBe(0);
  });
});
