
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
  waitFor,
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

  // Test 1: Login form renders correctly.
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

  // Test 2: Switch from login to registration.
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

  // Test 3: Successful registration.
  it("submits a registration request successfully", async () => {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);

      if (url.endsWith("/me")) {
        return {
          ok: false,
          status: 401,
          json: async () => ({
            detail: "Not authenticated",
          }),
        } as Response;
      }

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

    fireEvent.click(
      screen.getByRole("button", {
        name: "Create an account",
      })
    );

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

    fireEvent.click(
      screen.getByRole("button", {
        name: "Create my account",
      })
    );

    expect(
      await screen.findByText(
        "Your account has been created. Please sign in."
      )
    ).toBeInTheDocument();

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

  // Test 4: Successful login.
  it("logs in successfully", async () => {
    const fetchMock = vi.mocked(fetch);
    let meRequests = 0;

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);

      if (url.endsWith("/me")) {
        meRequests++;

        // First request: initial session check.
        if (meRequests === 1) {
          return {
            ok: false,
            status: 401,
            json: async () => ({
              detail: "Not authenticated",
            }),
          } as Response;
        }

        // Second request: verify successful login.
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 1,
            email: "test@example.com",
          }),
        } as Response;
      }

      if (url.endsWith("/login")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            detail: "Login successful",
          }),
        } as Response;
      }

      if (url.endsWith("/letters")) {
        return {
          ok: true,
          status: 200,
          json: async () => [],
        } as Response;
      }

      throw new Error(`Unexpected API request: ${url}`);
    });

    render(<Home />);

    await screen.findByRole("heading", {
      name: "Welcome back.",
    });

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

    fireEvent.click(
      screen.getByRole("button", {
        name: "Sign in",
      })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/login"),
        expect.objectContaining({
          method: "POST",
          credentials: "include",
        })
      );

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/letters"),
        expect.objectContaining({
          credentials: "include",
        })
      );
    });

    expect(meRequests).toBe(2);
  });

  // Test 5: Failed login.
  it("displays an error when login fails", async () => {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);

      if (url.endsWith("/me")) {
        return {
          ok: false,
          status: 401,
          json: async () => ({
            detail: "Not authenticated",
          }),
        } as Response;
      }

      if (url.endsWith("/login")) {
        return {
          ok: false,
          status: 401,
          json: async () => ({
            detail: "Incorrect email or password",
          }),
        } as Response;
      }

      throw new Error(`Unexpected API request: ${url}`);
    });

    render(<Home />);

    await screen.findByRole("heading", {
      name: "Welcome back.",
    });

    fireEvent.change(
      screen.getByLabelText("Email address"),
      {
        target: { value: "test@example.com" },
      }
    );

    fireEvent.change(
      screen.getByLabelText("Password"),
      {
        target: { value: "WrongPassword123!" },
      }
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Sign in",
      })
    );

    expect(
      await screen.findByText(
        "Incorrect email or password"
      )
    ).toBeInTheDocument();
  });
});
