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

describe("Chithi letter editor", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // Mock an authenticated user and an initially empty letter list.
  function mockAuthenticatedUser() {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/me")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 1,
            email: "test@example.com",
          }),
        } as Response;
      }

      if (url.endsWith("/letters") && method === "GET") {
        return {
          ok: true,
          status: 200,
          json: async () => [],
        } as Response;
      }

      throw new Error("Unexpected API request: " + method + " " + url);
    });

    return fetchMock;
  }

  // Fill in all required letter fields.
  function fillLetterForm() {
    fireEvent.change(screen.getByLabelText("Your name"), {
      target: { value: "Bhupendra" },
    });

    fireEvent.change(screen.getByLabelText("Their name"), {
      target: { value: "Family" },
    });

    fireEvent.change(
      screen.getByLabelText("Your relationship"),
      {
        target: { value: "Family" },
      }
    );

    fireEvent.change(screen.getByLabelText("Your letter"), {
      target: {
        value: "Dear family, I hope you are doing well.",
      },
    });
  }

  // Find the Save button. The button also contains an arrow.
  function getSaveButton() {
    return screen.getByRole("button", {
      name: /Save my letter/,
    });
  }

  it("displays the letter editor", async () => {
    mockAuthenticatedUser();

    render(<Home />);

    expect(
      await screen.findByLabelText("Your name")
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Their name")
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Your relationship")
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Your letter")
    ).toBeInTheDocument();

    expect(getSaveButton()).toBeInTheDocument();
  });

  it("displays the available paper styles", async () => {
    mockAuthenticatedUser();

    render(<Home />);

    await screen.findByLabelText("Your name");

    expect(
      screen.getByRole("button", { name: "Classic" })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Minimal" })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Personal" })
    ).toBeInTheDocument();

    // Verify that another style can be selected.
    fireEvent.click(
      screen.getByRole("button", { name: "Minimal" })
    );
  });

  it("saves a letter successfully", async () => {
    const fetchMock = mockAuthenticatedUser();

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/me")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 1,
            email: "test@example.com",
          }),
        } as Response;
      }

      if (url.endsWith("/letters") && method === "GET") {
        return {
          ok: true,
          status: 200,
          json: async () => [],
        } as Response;
      }

      if (url.endsWith("/letters") && method === "POST") {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            id: 1,
            sender_name: "Bhupendra",
            recipient_name: "Family",
            relationship: "Family",
            content: "Dear family, I hope you are doing well.",
            created_at: new Date().toISOString(),
          }),
        } as Response;
      }

      throw new Error("Unexpected API request: " + method + " " + url);
    });

    render(<Home />);

    await screen.findByLabelText("Your name");

    fillLetterForm();

    fireEvent.click(getSaveButton());

    expect(
      await screen.findByText("Your letter has been saved.")
    ).toBeInTheDocument();

    // Verify that the correct data was sent to the backend.
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/letters"),
        expect.objectContaining({
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sender_name: "Bhupendra",
            recipient_name: "Family",
            relationship: "Family",
            content: "Dear family, I hope you are doing well.",
          }),
        })
      );
    });

    // Saving should trigger another GET request to reload letters.
    await waitFor(() => {
      const getRequests = fetchMock.mock.calls.filter(
        ([input, init]) =>
          String(input).endsWith("/letters") &&
          (!init?.method || init.method === "GET")
      );

      expect(getRequests.length).toBeGreaterThanOrEqual(2);
    });
  });

  it("displays an error when saving a letter fails", async () => {
    const fetchMock = mockAuthenticatedUser();

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/me")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 1,
            email: "test@example.com",
          }),
        } as Response;
      }

      if (url.endsWith("/letters") && method === "GET") {
        return {
          ok: true,
          status: 200,
          json: async () => [],
        } as Response;
      }

      if (url.endsWith("/letters") && method === "POST") {
        return {
          ok: false,
          status: 500,
          json: async () => ({
            detail: "Database unavailable",
          }),
        } as Response;
      }

      throw new Error("Unexpected API request: " + method + " " + url);
    });

    render(<Home />);

    await screen.findByLabelText("Your name");

    fillLetterForm();

    fireEvent.click(getSaveButton());

    expect(
      await screen.findByText("Database unavailable")
    ).toBeInTheDocument();
  });

  it("does not save a letter when required fields are empty", async () => {
    const fetchMock = mockAuthenticatedUser();

    render(<Home />);

    await screen.findByLabelText("Your name");

    fireEvent.click(getSaveButton());

    expect(
      await screen.findByText(
        "Please complete all fields before saving."
      )
    ).toBeInTheDocument();

    // No POST request should be sent for an incomplete letter.
    const postRequests = fetchMock.mock.calls.filter(
      ([input, init]) =>
        String(input).endsWith("/letters") &&
        init?.method === "POST"
    );

    expect(postRequests).toHaveLength(0);
  });
});