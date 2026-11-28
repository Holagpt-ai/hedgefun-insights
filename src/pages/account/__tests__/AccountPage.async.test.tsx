import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AccountPage from "@/pages/account/AccountPage";
import { toast } from "@/hooks/use-toast";

const authState = vi.hoisted(() => ({
  user: {
    id: "user-a",
    email: "a@example.com",
  } as { id: string; email: string } | null,
  profile: {
    full_name: "Alice",
    email: "a@example.com",
    plan: "free",
    subscription_status: "inactive",
    current_period_end: null,
    stripe_subscription_id: null,
    avatar_url: null,
    preferred_theme: null,
    preferred_language: "en",
  },
  loading: false,
  refreshProfile: vi.fn(),
}));

const newsletterHarness = vi.hoisted(() => {
  let fetchImpl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> =
    async () =>
      new Response(JSON.stringify({ subscribed: false, unsubscribed_at: null }), {
        status: 200,
      });
  return {
    fetch: (input: RequestInfo | URL, init?: RequestInit) => fetchImpl(input, init),
    setFetch(impl: typeof fetchImpl) {
      fetchImpl = impl;
    },
    reset() {
      fetchImpl = async () =>
        new Response(JSON.stringify({ subscribed: false, unsubscribed_at: null }), {
          status: 200,
        });
    },
  };
});

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: authState.user,
    profile: authState.profile,
    loading: authState.loading,
    refreshProfile: authState.refreshProfile,
    signOut: vi.fn(),
  }),
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: "en" as const, setLanguage: vi.fn() }),
}));

vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ theme: "light" as const, toggleTheme: vi.fn() }),
}));

vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/integrations/supabase/client")>();
  return {
    ...actual,
    supabase: {
      auth: {
        getSession: vi.fn().mockImplementation(async () => ({
          data: {
            session: authState.user
              ? { access_token: "tok", user: { id: authState.user.id } }
              : null,
          },
          error: null,
        })),
      },
      from: vi.fn(() => ({
        update: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue({ error: null }),
        })),
      })),
    },
  };
});

const toastMock = vi.mocked(toast);

function renderAccount() {
  return render(
    <MemoryRouter>
      <AccountPage />
    </MemoryRouter>,
  );
}

describe("AccountPage — async identity ownership", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", newsletterHarness.fetch);
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "anon-key");
    newsletterHarness.reset();
    authState.user = { id: "user-a", email: "a@example.com" };
    authState.profile = { ...authState.profile, full_name: "Alice" };
    toastMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("does not apply Account A newsletter status after switch to Account B", async () => {
    let resolveSlow: (value: Response) => void;
    const slow = new Promise<Response>((resolve) => {
      resolveSlow = resolve;
    });
    newsletterHarness.setFetch(async () => slow);

    const view = renderAccount();
    expect(screen.getByText("Loading newsletter status…")).toBeInTheDocument();

    authState.user = { id: "user-b", email: "b@example.com" };
    authState.profile = { ...authState.profile, full_name: "Bob", email: "b@example.com" };
    newsletterHarness.setFetch(async () =>
      new Response(JSON.stringify({ subscribed: true, unsubscribed_at: null }), {
        status: 200,
      }),
    );
    view.rerender(
      <MemoryRouter>
        <AccountPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText("You are subscribed.")).toBeInTheDocument());

    await act(async () => {
      resolveSlow!(
        new Response(JSON.stringify({ subscribed: true, unsubscribed_at: null }), {
          status: 200,
        }),
      );
    });

    expect(screen.getByText("You are subscribed.")).toBeInTheDocument();
    expect(screen.queryByText("Alice")).toBeNull();
    expect(screen.getByDisplayValue("Bob")).toBeInTheDocument();
  });

  it("does not toast newsletter success after unmount (logout)", async () => {
    let resolveMutate: (value: Response) => void;
    const slowMutate = new Promise<Response>((resolve) => {
      resolveMutate = resolve;
    });

    newsletterHarness.setFetch(async (_input, init) => {
      const method = init?.method ?? "GET";
      if (method === "POST") return slowMutate;
      return new Response(JSON.stringify({ subscribed: false, unsubscribed_at: null }), {
        status: 200,
      });
    });

    const view = renderAccount();
    await waitFor(() => expect(screen.getByText("You are not subscribed.")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));

    authState.user = null;
    view.rerender(
      <MemoryRouter>
        <AccountPage />
      </MemoryRouter>,
    );

    await act(async () => {
      resolveMutate!(
        new Response(JSON.stringify({ success: true, status: "subscribed" }), { status: 200 }),
      );
    });

    expect(toastMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "Subscribed to Market Bullets" }),
    );
  });

  it("does not toast Account A newsletter success after switch to Account B", async () => {
    let resolveMutate: (value: Response) => void;
    const slowMutate = new Promise<Response>((resolve) => {
      resolveMutate = resolve;
    });

    newsletterHarness.setFetch(async (_input, init) => {
      const method = init?.method ?? "GET";
      if (method === "POST") return slowMutate;
      return new Response(JSON.stringify({ subscribed: false, unsubscribed_at: null }), {
        status: 200,
      });
    });

    const view = renderAccount();
    await waitFor(() => expect(screen.getByText("You are not subscribed.")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));

    authState.user = { id: "user-b", email: "b@example.com" };
    authState.profile = { ...authState.profile, full_name: "Bob", email: "b@example.com" };
    newsletterHarness.setFetch(async () =>
      new Response(JSON.stringify({ subscribed: false, unsubscribed_at: null }), { status: 200 }),
    );
    view.rerender(
      <MemoryRouter>
        <AccountPage />
      </MemoryRouter>,
    );

    await act(async () => {
      resolveMutate!(
        new Response(JSON.stringify({ success: true, status: "subscribed" }), { status: 200 }),
      );
    });

    expect(toastMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "Subscribed to Market Bullets" }),
    );
  });
});