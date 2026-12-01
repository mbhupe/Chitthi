
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import Home from "../app/page";

describe("Chithi authentication", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("displays the login form", async () => {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: "Not authenticated" }),
    } as Response);

    render(<Home />);

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back.",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Email address")
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Password")
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Sign in" })
    ).toBeInTheDocument();
  });

  it("switches to registration mode", async () => {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: "Not authenticated" }),
    } as Response);

    render(<Home />);

    await screen.findByRole("heading", {
      name: "Welcome back.",
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Create an account",
      })
    );

    expect(
      screen.getByRole("heading", {
        name: "A place of your own.",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Create my account",
      })
    ).toBeInTheDocument();
  });

  it("submits a registration request successfully", async () => {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);

      // Initial session check: user is not logged in.
      if (url.endsWith("/me")) {
        return {
          ok: false,
          status: 401,
          json: async () => ({
            detail: "Not authenticated",
          }),
        } as Response;
      }

      // Registration request succeeds.
      if (url.endsWith("/register")) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            detail: "Account created",
          }),
        } as Response;
      }

      throw new Error(`Unexpected API request: ${url}`);
    });

    render(<Home />);

    await screen.findByRole("heading", {
      name: "Welcome back.",
    });

    // Switch to registration.
    fireEvent.click(
      screen.getByRole("button", {
        name: "Create an account",
      })
    );

    // Enter registration details.
    fireEvent.change(
      screen.getByLabelText("Email address"),
      {
        target: { value: "test@example.com" },
      }
    );

    fireEvent.change(
      screen.getByLabelText("Password"),
      {
        target: { value: "SecurePassword123!" },
      }
    );

    // Submit registration.
    fireEvent.click(
      screen.getByRole("button", {
        name: "Create my account",
      })
    );

    // Verify success message.
    expect(
      await screen.findByText(
        "Your account has been created. Please sign in."
      )
    ).toBeInTheDocument();

    // Verify the registration API request.
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/register"),
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "test@example.com",
          password: "SecurePassword123!",
        }),
      })
    );
  });
});
