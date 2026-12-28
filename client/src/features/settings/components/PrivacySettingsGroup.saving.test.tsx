import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { PrivacySettingsGroup } from "./PrivacySettingsGroup";

const fake = vi.hoisted(() => {
  const initial = {
    province: "ha-noi",
    isPrivate: false,
    messagePolicy: "everyone",
    activityVisibility: "everyone",
    autoPostAchievements: true,
  };
  type State = typeof initial;
  type Pending = {
    input: Partial<State>;
    resolve: (value: State) => void;
    reject: (error: Error) => void;
  };
  const pending: Pending[] = [];
  return {
    initial,
    current: { ...initial },
    pending,
    deferPrivacyRead: false,
    pendingReads: [] as ((value: State) => void)[],
    inFlight: 0,
    maxInFlight: 0,
  };
});

vi.mock("@/lib/trpc", () => {
  const pathFilter = (name?: string) => ({
    queryKey: [name ? ["social", name] : ["social"]],
  });
  const query = (name: string, queryFn: () => Promise<unknown>) => {
    const key = [["social", name], { type: "query" }];
    return {
      queryOptions: (_input: unknown, options: Record<string, unknown>) => ({
        ...options,
        queryKey: key,
        queryFn,
      }),
      queryKey: () => key,
      queryFilter: () => pathFilter(name),
    };
  };
  const updateKey = [["social", "updatePrivacy"]];
  return {
    useTRPC: () => ({
      social: {
        pathFilter: () => pathFilter(),
        privacy: query("privacy", async () =>
          fake.deferPrivacyRead
            ? await new Promise<typeof fake.initial>(resolve =>
                fake.pendingReads.push(resolve)
              )
            : { ...fake.current }
        ),
        blocked: query("blocked", async () => []),
        updatePrivacy: {
          mutationKey: () => updateKey,
          mutationOptions: (options: Record<string, unknown>) => ({
            ...options,
            mutationKey: updateKey,
            mutationFn: (input: Partial<typeof fake.initial>) =>
              new Promise((resolve, reject) => {
                fake.inFlight++;
                fake.maxInFlight = Math.max(fake.maxInFlight, fake.inFlight);
                fake.pending.push({ input, resolve, reject });
              }),
          }),
        },
      },
    }),
  };
});

let client: QueryClient;
beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});
beforeEach(() => {
  localStorage.setItem("cfop-language", "en");
  fake.current = { ...fake.initial };
  fake.pending.length = 0;
  fake.deferPrivacyRead = false;
  fake.pendingReads.length = 0;
  fake.inFlight = 0;
  fake.maxInFlight = 0;
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

const mount = () =>
  render(
    <QueryClientProvider client={client}>
      <LanguageProvider>
        <PrivacySettingsGroup />
      </LanguageProvider>
    </QueryClientProvider>
  );
const province = () => screen.getByRole("combobox", { name: "Province" });
const message = () =>
  screen.getByRole("combobox", { name: "Who can message you" });
const choose = async (
  user: ReturnType<typeof userEvent.setup>,
  trigger: HTMLElement,
  option: string
) => {
  await user.click(trigger);
  await user.click(screen.getByRole("option", { name: option }));
};
async function settle(index: number, fail = false) {
  const pending = fake.pending[index];
  expect(pending).toBeDefined();
  await act(async () => {
    fake.inFlight--;
    if (fail) pending.reject(new Error("temporary failure"));
    else {
      // The artificial database commits at completion, not request start.
      fake.current = { ...fake.current, ...pending.input };
      pending.resolve({ ...fake.current });
    }
  });
}

it("keeps a later withdrawal even when an earlier full privacy snapshot would finish last", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("combobox", { name: "Province" });
  await choose(user, message(), "Friends only");
  await waitFor(() => expect(fake.pending).toHaveLength(1));
  expect(fake.pending[0].input).toEqual({ messagePolicy: "friends" });

  if ((province() as HTMLButtonElement).disabled) {
    // A pending save must finish and refresh before the next consent edit.
    expect(screen.getByText("Saving…")).toBeTruthy();
    await settle(0);
    await waitFor(() => expect(province()).not.toBeDisabled());
    await choose(user, province(), "Not set");
    await waitFor(() => expect(fake.pending).toHaveLength(2));
    await settle(1);
  } else {
    // Baseline accepts a second full snapshot while the first is still
    // outstanding. Commit the newer withdrawal, then finish the older write.
    await choose(user, province(), "Not set");
    await waitFor(() => expect(fake.pending).toHaveLength(2));
    await settle(1);
    await settle(0);
  }
  await waitFor(() => expect(client.isMutating()).toBe(0));
  await waitFor(() => expect(province()).toHaveTextContent("Not set"));
  expect(fake.current.province).toBe("");
  expect(fake.current.messagePolicy).toBe("friends");
  expect(fake.maxInFlight).toBe(1);
});

it("keeps all privacy settings locked across a remount until the pending write is settled", async () => {
  const user = userEvent.setup();
  const page = mount();
  await screen.findByRole("combobox", { name: "Province" });
  await choose(user, message(), "Friends only");
  await waitFor(() => expect(fake.pending).toHaveLength(1));
  page.unmount();
  mount();
  expect(province()).toBeDisabled();
  expect(message()).toBeDisabled();
  expect(
    screen.getByRole("combobox", { name: "Who can see your activity" })
  ).toBeDisabled();
  expect(
    screen.getByRole("switch", { name: /^Private account/ })
  ).toBeDisabled();
  for (const toggle of screen.getAllByRole("switch"))
    expect(toggle).toBeDisabled();
  expect(screen.getByText("Saving…")).toBeTruthy();

  await settle(0);
  await waitFor(() => expect(province()).not.toBeDisabled());
  expect(message()).toHaveTextContent("Friends only");
  await user.click(screen.getByRole("switch", { name: /^Private account/ }));
  await waitFor(() => expect(fake.pending).toHaveLength(2));
  expect(fake.pending[1].input).toEqual({ isPrivate: true });
  await settle(1);
  await waitFor(() =>
    expect(
      screen.getByRole("switch", { name: /^Private account/ })
    ).toBeChecked()
  );
  expect(fake.maxInFlight).toBe(1);
});

it("refreshes after a rejected update, then lets the user retry the withdrawal", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("combobox", { name: "Province" });
  await choose(user, province(), "Not set");
  await waitFor(() => expect(fake.pending).toHaveLength(1));
  expect(province()).toBeDisabled();
  await settle(0, true);
  await waitFor(() => expect(province()).not.toBeDisabled());
  expect(province()).toHaveTextContent("Hà Nội");
  expect(fake.current.province).toBe("ha-noi");

  await choose(user, province(), "Not set");
  await waitFor(() => expect(fake.pending).toHaveLength(2));
  await settle(1);
  await waitFor(() => expect(province()).not.toBeDisabled());
  expect(province()).toHaveTextContent("Not set");
  expect(fake.current.province).toBe("");
  expect(fake.maxInFlight).toBe(1);
});

it("shows the Vietnamese saving status through the awaited privacy refetch", async () => {
  const user = userEvent.setup();
  localStorage.setItem("cfop-language", "vi");
  mount();
  const privateSwitch = await screen.findByRole("switch", {
    name: /^Tài khoản riêng tư/,
  });
  await user.click(privateSwitch);
  await waitFor(() => expect(fake.pending).toHaveLength(1));
  fake.deferPrivacyRead = true;
  await settle(0);
  await waitFor(() => expect(fake.pendingReads).toHaveLength(1));
  expect(client.isMutating()).toBe(1);
  expect(privateSwitch).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Đang lưu…");
  await act(async () => fake.pendingReads[0]({ ...fake.current }));
  await waitFor(() => expect(privateSwitch).not.toBeDisabled());
  expect(privateSwitch).toBeChecked();
  expect(screen.queryByText("Đang lưu…")).toBeNull();
});

it("does not restore an opted-out province when an independent stale cache edits only message policy", async () => {
  const user = userEvent.setup();
  const staleClient = client;
  const oldPage = mount();
  await screen.findByRole("combobox", { name: "Province" });
  expect(province()).toHaveTextContent("Hà Nội");
  oldPage.unmount();

  // A second browser loads its own client cache and withdraws publication.
  const freshClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  try {
    client = freshClient;
    const freshPage = mount();
    await screen.findByRole("combobox", { name: "Province" });
    await choose(user, province(), "Not set");
    await waitFor(() => expect(fake.pending).toHaveLength(1));
    await settle(0);
    await waitFor(() => expect(province()).not.toBeDisabled());
    expect(fake.current.province).toBe("");
    freshPage.unmount();

    // The older browser's cache still legitimately shows the last value
    // that device read. Its unrelated message change must not publish it.
    client = staleClient;
    mount();
    expect(province()).toHaveTextContent("Hà Nội");
    await choose(user, message(), "Friends only");
    await waitFor(() => expect(fake.pending).toHaveLength(2));
    await settle(1);
    await waitFor(() => expect(message()).not.toBeDisabled());
    expect(fake.current).toMatchObject({
      province: "",
      messagePolicy: "friends",
    });
    expect(province()).toHaveTextContent("Not set");
    expect(fake.pending.map(p => p.input)).toEqual([
      { province: "" },
      { messagePolicy: "friends" },
    ]);
  } finally {
    freshClient.clear();
    client = staleClient;
  }
});
