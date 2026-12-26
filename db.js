/*
 * db.js: data layer for Campus Club Events, backed by Supabase (PostgreSQL).
 * There are no duplicate or delete checks here on purpose: the database enforces
 * its own rules, and its real error is passed back to the app and the Inspector.
 */
(function () {
  const TABLES = {
    clubs: [["id", "PK"], ["name"], ["category"], ["contact_email"]],
    events: [["id", "PK"], ["club_id", "FK"], ["title"], ["event_date"], ["location"], ["capacity"]],
    rsvps: [["id", "PK"], ["event_id", "FK"], ["student_name"], ["student_email"], ["created_at"]]
  };
  const OFFLINE =
    "Cannot reach the Supabase database. Free projects pause after 7 days without use; the owner can press Resume project in the Supabase dashboard.";

  let client = null;
  let mode = "offline"; // "supabase" | "offline"
  let statusMessage = "Connecting...";
  let lastLog = { ok: true, action: "INIT", message: "Connecting to Supabase." };

  function recordLog(ok, action, message) {
    lastLog = { ok, action, message, at: new Date().toLocaleTimeString() };
  }

  // An empty box is a missing value, so send NULL and let NOT NULL decide.
  const text = (v) => (v === null || v === undefined || String(v).trim() === "" ? null : String(v).trim());
  const num = (v) => (text(v) === null ? null : Number(v));

  function toError(error) {
    return {
      code: error.code || "",
      message: error.message || "Database request failed.",
      details: error.details || ""
    };
  }

  async function run(action, build, describe) {
    if (!client) {
      const error = { code: "OFFLINE", message: OFFLINE, details: "" };
      recordLog(false, action, error.message);
      return { ok: false, error };
    }
    let res;
    try {
      res = await build();
    } catch (e) {
      res = { error: { message: String((e && e.message) || e) } };
    }
    if (res.error) {
      const error = toError(res.error);
      // No database code and no HTTP status means the request never got an answer.
      if (!error.code && !res.status) {
        mode = "offline";
        statusMessage = OFFLINE;
        error.message = OFFLINE;
      }
      recordLog(false, action, `${error.code ? `[${error.code}] ` : ""}${error.message}${error.details ? ` (${error.details})` : ""}`);
      return { ok: false, error };
    }
    mode = "supabase";
    statusMessage = "Connected to live PostgreSQL through Supabase.";
    const summary = describe ? describe(res.data) : "Done.";
    if (action) recordLog(true, action, summary);
    return { ok: true, data: res.data, summary };
  }

  const insert = (table, row, label) =>
    run(`INSERT ${table}`, () => client.from(table).insert(row).select().single(), (d) => `Added ${label} #${d.id} in PostgreSQL.`);

  const remove = (table, id, label) =>
    run(`DELETE ${table}`, () => client.from(table).delete().eq("id", id).select().single(), () => `Deleted ${label} #${id} in PostgreSQL.`);

  async function readAll() {
    const names = Object.keys(TABLES);
    const results = await Promise.all(names.map((t) => run("", () => client.from(t).select("*").order("id"))));
    const failed = results.find((r) => !r.ok);
    if (failed) return failed;
    return { ok: true, data: Object.fromEntries(names.map((t, i) => [t, results[i].data])) };
  }

  window.AppDB = {
    async init() {
      const cfg = window.APP_CONFIG || {};
      if (window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
        client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      }
      const res = await run("CONNECT", () => client.from("clubs").select("id").limit(1), () => "Connected to live PostgreSQL through Supabase.");
      if (!res.ok) {
        mode = "offline";
        statusMessage = res.error.message;
      }
      return { mode, message: statusMessage };
    },

    getStatus() {
      return { mode, message: statusMessage, lastLog };
    },

    getAll: readAll,

    createClub({ name, category, contact_email }) {
      return insert("clubs", { name: text(name), category: text(category), contact_email: text(contact_email) }, "club");
    },

    renameClub(id, newName) {
      return run(
        "UPDATE clubs",
        () => client.from("clubs").update({ name: text(newName) }).eq("id", id).select().single(),
        (d) => `Renamed club #${d.id} to "${d.name}". Its events only store club_id ${d.id}, so they needed no change.`
      );
    },

    deleteClub(id) {
      return remove("clubs", id, "club");
    },

    createEvent({ club_id, title, event_date, location, capacity }) {
      return insert(
        "events",
        { club_id: num(club_id), title: text(title), event_date: text(event_date), location: text(location), capacity: num(capacity) },
        "event"
      );
    },

    deleteEvent(id) {
      return remove("events", id, "event");
    },

    createRsvp({ event_id, student_name, student_email }) {
      return insert(
        "rsvps",
        { event_id: num(event_id), student_name: text(student_name), student_email: text(student_email) },
        "RSVP"
      );
    },

    deleteRsvp(id) {
      return remove("rsvps", id, "RSVP");
    },

    async getInspectorSnapshot() {
      const res = await readAll();
      const rows = res.ok ? res.data : {};
      return {
        mode,
        statusMessage,
        lastLog,
        syncedAt: new Date().toLocaleTimeString(),
        tables: Object.entries(TABLES).map(([name, cols]) => ({
          name,
          columns: cols.map(([key, badge]) => (badge ? { key, badge } : { key })),
          rows: rows[name] || []
        }))
      };
    }
  };
})();
