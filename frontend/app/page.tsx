
"use client";

import { useEffect, useState, type FormEvent } from "react";

const API =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type Letter = {
  id: number;
  sender_name: string;
  recipient_name: string;
  relationship: string;
  content: string;
  created_at: string;
};

type PaperStyle = "classic" | "minimal" | "personal";

type User = {
  id: number;
  email: string;
};

export default function Home() {
  // -----------------------------------------------
  // AUTHENTICATION STATE
  // -----------------------------------------------

  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authMessage, setAuthMessage] = useState("");

  // -----------------------------------------------
  // LETTER EDITOR STATE
  // -----------------------------------------------

  const [sender, setSender] = useState("");
  const [recipient, setRecipient] = useState("");
  const [relationship, setRelationship] = useState("");
  const [content, setContent] = useState("");

  const [letters, setLetters] = useState<Letter[]>([]);
  const [style, setStyle] = useState<PaperStyle>("classic");
  const [activeLetter, setActiveLetter] = useState<number | null>(null);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [displayDate, setDisplayDate] = useState("");

  // -----------------------------------------------
  // INITIAL PAGE LOAD
  // -----------------------------------------------

  useEffect(() => {
    setDisplayDate(
      new Date().toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    );

    checkSession();
  }, []);

  // -----------------------------------------------
  // CHECK WHETHER THE USER IS LOGGED IN
  // -----------------------------------------------

  async function checkSession() {
    try {
      const response = await fetch(`${API}/me`, {
        credentials: "include",
      });

      if (!response.ok) {
        setUser(null);
        return;
      }

      const currentUser: User = await response.json();

      setUser(currentUser);
      await loadLetters();
    } catch (error) {
      console.error("Session check failed:", error);
      setUser(null);
      setAuthMessage("Unable to connect to Chithi. Please try again.");
    } finally {
      setCheckingSession(false);
    }
  }

  // -----------------------------------------------
  // REGISTER A NEW ACCOUNT
  // -----------------------------------------------

  async function registerAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setAuthLoading(true);
    setAuthMessage("");

    try {
      const response = await fetch(`${API}/register`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Registration failed.");
      }

      setAuthMode("login");
      setPassword("");
      setAuthMessage(
        "Your account has been created. Please sign in."
      );
    } catch (error) {
      setAuthMessage(
        error instanceof Error
          ? error.message
          : "Unable to create your account."
      );
    } finally {
      setAuthLoading(false);
    }
  }

  // -----------------------------------------------
  // LOG IN
  // -----------------------------------------------

  async function loginAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setAuthLoading(true);
    setAuthMessage("");

    try {
      const response = await fetch(`${API}/login`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Login failed.");
      }

      // The backend sets the HTTP-only session cookie.
      // We retrieve the authenticated user from /me.
      const userResponse = await fetch(`${API}/me`, {
        credentials: "include",
      });

      if (!userResponse.ok) {
        throw new Error("Could not verify your login.");
      }

      const currentUser: User = await userResponse.json();

      setUser(currentUser);
      setPassword("");
      setAuthMessage("");
      setMessage("Welcome back to Chithi.");

      await loadLetters();
    } catch (error) {
      setAuthMessage(
        error instanceof Error
          ? error.message
          : "Unable to log in."
      );
    } finally {
      setAuthLoading(false);
    }
  }

  // -----------------------------------------------
  // LOG OUT
  // -----------------------------------------------

  async function logout() {
    try {
      const response = await fetch(`${API}/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed.");
      }

      setUser(null);
      setLetters([]);
      clearEditor();
      setEmail("");
      setPassword("");
      setAuthMode("login");
      setAuthMessage("");
      setMessage("");
    } catch (error) {
      console.error("Logout error:", error);
      setMessage("Could not log out. Please try again.");
    }
  }

  // -----------------------------------------------
  // LOAD THE CURRENT USER'S LETTERS
  // -----------------------------------------------

  async function loadLetters() {
    try {
      const response = await fetch(`${API}/letters`, {
        credentials: "include",
      });

      if (response.status === 401) {
        setUser(null);
        setLetters([]);
        return;
      }

      if (!response.ok) {
        throw new Error("Could not load letters.");
      }

      const data: Letter[] = await response.json();

      setLetters(data);
    } catch (error) {
      console.error("Error loading letters:", error);
      setMessage("Could not load your saved letters.");
    }
  }

  // -----------------------------------------------
  // SAVE A LETTER
  // -----------------------------------------------

  async function saveLetter() {
    if (
      !sender.trim() ||
      !recipient.trim() ||
      !relationship.trim() ||
      !content.trim()
    ) {
      setMessage("Please complete all fields before saving.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(`${API}/letters`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender_name: sender,
          recipient_name: recipient,
          relationship,
          content,
        }),
      });

      if (response.status === 401) {
        setUser(null);
        throw new Error("Your session expired. Please log in again.");
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not save letter.");
      }

      setMessage("Your letter has been saved.");
      clearEditor();

      await loadLetters();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while saving."
      );
    } finally {
      setLoading(false);
    }
  }

  // -----------------------------------------------
  // DELETE A LETTER
  // -----------------------------------------------

  async function deleteLetter(id: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this letter?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API}/letters/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.status === 401) {
        setUser(null);
        throw new Error("Your session expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error("Could not delete this letter.");
      }

      if (activeLetter === id) {
        clearEditor();
      }

      setMessage("Letter deleted.");

      await loadLetters();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not delete this letter."
      );
    }
  }

  // -----------------------------------------------
  // OPEN A SAVED LETTER IN THE EDITOR
  // -----------------------------------------------

  function openLetter(letter: Letter) {
    setSender(letter.sender_name);
    setRecipient(letter.recipient_name);
    setRelationship(letter.relationship);
    setContent(letter.content);
    setActiveLetter(letter.id);

    setMessage("You are viewing a saved letter.");
    window.location.hash = "write";
  }

  // -----------------------------------------------
  // CLEAR THE EDITOR
  // -----------------------------------------------

  function clearEditor() {
    setSender("");
    setRecipient("");
    setRelationship("");
    setContent("");
    setActiveLetter(null);
  }

  // -----------------------------------------------
  // FORMAT DATABASE DATE WITHOUT new Date()
  // -----------------------------------------------

  function formatStoredDate(value: string) {
    if (!value) return "";

    const datePart = value.split(" ")[0];
    const parts = datePart.split("-");

    if (parts.length !== 3) return "";

    const [year, month, day] = parts;

    const monthNames = [
      "Jan", "Feb", "Mar", "Apr",
      "May", "Jun", "Jul", "Aug",
      "Sep", "Oct", "Nov", "Dec",
    ];

    const monthIndex = Number(month) - 1;
    const dayNumber = Number(day);

    if (
      !Number.isInteger(monthIndex) ||
      monthIndex < 0 ||
      monthIndex > 11 ||
      !Number.isInteger(dayNumber)
    ) {
      return "";
    }

    return `${monthNames[monthIndex]} ${dayNumber}, ${year}`;
  }

  // -----------------------------------------------
  // LOADING SCREEN
  // -----------------------------------------------

  if (checkingSession) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f7f5ef",
          color: "#263f35",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "42px", fontStyle: "italic" }}>
            chithi.
          </div>
          <p style={{ marginTop: "12px", color: "#85877e" }}>
            Preparing your letters...
          </p>
        </div>
      </main>
    );
  }

  // -----------------------------------------------
  // LOGIN AND REGISTRATION SCREEN
  // -----------------------------------------------

  if (!user) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "30px 20px",
          background:
            "radial-gradient(circle at 85% 15%, #e5e9df, transparent 35%), #f7f5ef",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "440px",
            padding: "48px 42px",
            background: "#fffefa",
            border: "1px solid #e8e4da",
            boxShadow: "0 25px 70px rgba(38, 63, 53, 0.09)",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: "38px" }}>
            <div
              style={{
                fontFamily: "Georgia, serif",
                fontSize: "43px",
                color: "#263f35",
                fontStyle: "italic",
              }}
            >
              chithi.
            </div>

            <p
              style={{
                marginTop: "10px",
                fontSize: "9px",
                letterSpacing: "2px",
                color: "#b69a65",
              }}
            >
              A LITTLE PAPER. A LOT OF HEART.
            </p>
          </div>

          <h1
            style={{
              fontFamily: "Georgia, serif",
              fontWeight: 400,
              fontSize: "32px",
              textAlign: "center",
              color: "#263f35",
            }}
          >
            {authMode === "login"
              ? "Welcome back."
              : "A place of your own."}
          </h1>

          <p
            style={{
              textAlign: "center",
              color: "#85877e",
              fontSize: "13px",
              lineHeight: 1.7,
              margin: "12px 0 30px",
            }}
          >
            {authMode === "login"
              ? "Sign in to your private letter collection."
              : "Create an account and start writing from the heart."}
          </p>

          <form
            onSubmit={
              authMode === "login"
                ? loginAccount
                : registerAccount
            }
          >
            <label
              htmlFor="auth-email"
              style={{
                display: "block",
                fontSize: "12px",
                color: "#555c52",
                marginBottom: "8px",
              }}
            >
              Email address
            </label>

            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              style={authInputStyle}
            />

            <label
              htmlFor="auth-password"
              style={{
                display: "block",
                fontSize: "12px",
                color: "#555c52",
                margin: "19px 0 8px",
              }}
            >
              Password
            </label>

            <input
              id="auth-password"
              type="password"
              autoComplete={
                authMode === "login"
                  ? "current-password"
                  : "new-password"
              }
              required
              minLength={authMode === "register" ? 12 : 1}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                authMode === "register"
                  ? "At least 12 characters"
                  : "Your password"
              }
              style={authInputStyle}
            />

            {authMode === "register" && (
              <p
                style={{
                  color: "#85877e",
                  fontSize: "11px",
                  marginTop: "8px",
                  lineHeight: 1.6,
                }}
              >
                Use at least 12 characters. Avoid reusing a password
                from another website.
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              style={{
                width: "100%",
                padding: "16px",
                marginTop: "28px",
                border: "none",
                background: "#263f35",
                color: "white",
                fontSize: "12px",
                letterSpacing: "0.5px",
                cursor: authLoading ? "wait" : "pointer",
                opacity: authLoading ? 0.65 : 1,
              }}
            >
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                  ? "Sign in"
                  : "Create my account"}
            </button>
          </form>

          {authMessage && (
            <p
              role="alert"
              style={{
                marginTop: "18px",
                textAlign: "center",
                color: "#8b6553",
                fontSize: "12px",
                lineHeight: 1.6,
              }}
            >
              {authMessage}
            </p>
          )}

          <div
            style={{
              marginTop: "30px",
              paddingTop: "22px",
              borderTop: "1px solid #e8e4da",
              textAlign: "center",
              fontSize: "12px",
              color: "#85877e",
            }}
          >
            {authMode === "login"
              ? "New to Chithi? "
              : "Already have an account? "}

            <button
              type="button"
              onClick={() => {
                setAuthMode(
                  authMode === "login" ? "register" : "login"
                );
                setAuthMessage("");
                setPassword("");
              }}
              style={{
                border: "none",
                background: "transparent",
                color: "#526d5c",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {authMode === "login"
                ? "Create an account"
                : "Sign in"}
            </button>
          </div>

          <p
            style={{
              textAlign: "center",
              marginTop: "30px",
              color: "#aaa99f",
              fontSize: "10px",
            }}
          >
            Your letters belong to you.
          </p>
        </div>
      </main>
    );
  }

  // -----------------------------------------------
  // AUTHENTICATED CHITHI APPLICATION
  // -----------------------------------------------

  return (
    <main className="site-shell">
      {/* NAVIGATION */}

      <nav className="navbar">
        <div className="brand">
          <span className="brand-mark">c.</span>
          <span className="brand-name">chithi</span>
        </div>

        <div className="nav-links">
          <a href="#write">Write a letter</a>
          <a href="#saved">Saved letters</a>

          <button
            type="button"
            onClick={logout}
            style={{
              border: "none",
              background: "transparent",
              color: "#526d5c",
              fontSize: "12px",
              cursor: "pointer",
            }}
          >
            Sign out
          </button>
        </div>
      </nav>

      {/* HERO */}

      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">A LETTER CAN CHANGE EVERYTHING</p>

          <h1>
            Some things are
            <br />
            easier to <em>write</em>
            <br />
            than to say.
          </h1>

          <p className="hero-description">
            A quiet space to put your feelings into words.
            Write a letter to someone who matters, at your
            own pace, in your own way.
          </p>

          <a href="#write" className="primary-button">
            Write your letter <span>→</span>
          </a>
        </div>

        <div className="hero-decoration">
          <div className="envelope">
            <div className="envelope-letter">
              <span>Dear you,</span>
              <span className="envelope-line" />
              <span className="envelope-line" />
              <span className="envelope-line short" />
              <span className="envelope-signature">With love,</span>
            </div>
            <div className="envelope-flap" />
          </div>

          <p className="decoration-caption">
            A little paper. A lot of heart.
          </p>
        </div>
      </section>

      {/* EDITOR */}

      <section className="editor-section" id="write">
        <div className="section-heading">
          <p className="eyebrow">YOUR SPACE TO WRITE</p>
          <h2>Let's put it into words.</h2>
          <p>
            There is no perfect way to begin. Just start
            wherever your heart takes you.
          </p>
        </div>

        <div className="editor-grid">
          <div className="editor-panel">
            <div className="panel-heading">
              <span className="step-number">01</span>
              <h3>Who is this letter for?</h3>
            </div>

            <div className="form-group">
              <label htmlFor="sender">Your name</label>
              <input
                id="sender"
                type="text"
                maxLength={100}
                placeholder="Your name"
                value={sender}
                onChange={(event) => setSender(event.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="recipient">Their name</label>
              <input
                id="recipient"
                type="text"
                maxLength={100}
                placeholder="Who are you writing to?"
                value={recipient}
                onChange={(event) => setRecipient(event.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="relationship">Your relationship</label>
              <input
                id="relationship"
                type="text"
                maxLength={100}
                placeholder="e.g. Mother, Father, Daughter, Son"
                value={relationship}
                onChange={(event) =>
                  setRelationship(event.target.value)
                }
              />
            </div>

            <div className="panel-heading writing-heading">
              <span className="step-number">02</span>
              <h3>What would you like to say?</h3>
            </div>

            <div className="form-group">
              <label htmlFor="content">Your letter</label>
              <textarea
                id="content"
                maxLength={20000}
                placeholder={"Dear ...\n\nI've been meaning to tell you..."}
                rows={10}
                value={content}
                onChange={(event) => setContent(event.target.value)}
              />
              <span className="character-count">
                {content.length} characters
              </span>
            </div>

            <div className="panel-heading style-heading">
              <span className="step-number">03</span>
              <h3>Choose your paper</h3>
            </div>

            <div className="style-options">
              <button
                type="button"
                className={`style-option ${
                  style === "classic" ? "selected" : ""
                }`}
                onClick={() => setStyle("classic")}
              >
                <span className="style-swatch classic-swatch" />
                <span>Classic</span>
              </button>

              <button
                type="button"
                className={`style-option ${
                  style === "minimal" ? "selected" : ""
                }`}
                onClick={() => setStyle("minimal")}
              >
                <span className="style-swatch minimal-swatch" />
                <span>Minimal</span>
              </button>

              <button
                type="button"
                className={`style-option ${
                  style === "personal" ? "selected" : ""
                }`}
                onClick={() => setStyle("personal")}
              >
                <span className="style-swatch personal-swatch" />
                <span>Personal</span>
              </button>
            </div>

            <div className="editor-actions">
              <button
                type="button"
                className="primary-button save-button"
                onClick={saveLetter}
                disabled={loading}
              >
                {loading ? "Saving..." : "Save my letter"}
                <span>→</span>
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={clearEditor}
              >
                Start a new letter
              </button>
            </div>

            {message && (
              <p className="status-message" role="status">
                {message}
              </p>
            )}
          </div>

          {/* LIVE LETTER PREVIEW */}

          <div className="preview-panel">
            <div className="preview-heading">
              <span>YOUR LETTER PREVIEW</span>
              <span className="preview-indicator">
                <span className="indicator-dot" />
                Live preview
              </span>
            </div>

            <div className={`paper-preview paper-${style}`}>
              <div className="paper-top">
                <span>chithi</span>
                <span>✳</span>
              </div>

              <div className="paper-body">
                <p className="paper-date">{displayDate}</p>

                <p className="paper-greeting">
                  Dear {recipient.trim() || "someone special"},
                </p>

                <p className="paper-content">
                  {content.trim() ||
                    "Your words will find their place here..."}
                </p>

                <div className="paper-signoff">
                  <p>With love,</p>
                  <p className="paper-sender">
                    {sender.trim() || "Your name"}
                  </p>
                </div>
              </div>

              <div className="paper-footer">
                Written with care
              </div>
            </div>

            <p className="preview-note">
              Take your time. Your letter doesn't have to be perfect.
            </p>
          </div>
        </div>
      </section>

      {/* SAVED LETTERS */}

      <section className="saved-section" id="saved">
        <div className="section-heading">
          <p className="eyebrow">YOUR LETTER COLLECTION</p>
          <h2>Words worth keeping.</h2>
          <p>
            Your saved letters are waiting here whenever
            you're ready.
          </p>
        </div>

        {letters.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">✉</span>
            <h3>No letters yet.</h3>
            <p>Your first letter is waiting to be written.</p>
          </div>
        ) : (
          <div className="letters-grid">
            {letters.map((letter) => (
              <article className="letter-card" key={letter.id}>
                <div className="letter-card-top">
                  <span className="card-icon">✉</span>
                  <span className="card-date">
                    {formatStoredDate(letter.created_at)}
                  </span>
                </div>

                <h3>To {letter.recipient_name}</h3>

                <p className="letter-relationship">
                  {letter.relationship}
                </p>

                <p className="letter-excerpt">
                  {letter.content.length > 110
                    ? letter.content.slice(0, 110) + "..."
                    : letter.content}
                </p>

                <div className="letter-card-actions">
                  <button
                    type="button"
                    onClick={() => openLetter(letter)}
                  >
                    Open letter →
                  </button>

                  <button
                    type="button"
                    className="delete-button"
                    onClick={() => deleteLetter(letter.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* FOOTER */}

      <footer className="footer">
        <div className="footer-brand">chithi.</div>
        <p>Some things are easier to write than to say.</p>
        <span>Made with care.</span>
      </footer>
    </main>
  );
}

// -----------------------------------------------
// SHARED LOGIN INPUT STYLE
// -----------------------------------------------

const authInputStyle: React.CSSProperties = {
  width: "100%",
  padding: "14px",
  border: "1px solid #e3e0d6",
  background: "#fffefa",
  color: "#292c27",
  outline: "none",
  fontSize: "13px",
};
