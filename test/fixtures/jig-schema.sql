-- jig's run database schema (.jig/jig.db), generated from jig. Use it to build test databases.
-- Times are Unix epoch seconds (REAL). Rows with outcome NULL are runs in progress.

CREATE TABLE findings (
    run_id INTEGER NOT NULL REFERENCES runs(id),
    file TEXT NOT NULL,
    line INTEGER,
    severity TEXT NOT NULL,
    note TEXT NOT NULL,
    pass INTEGER NOT NULL DEFAULT 1,
    kind TEXT NOT NULL DEFAULT 'finding'
);

CREATE TABLE gate_results (
    run_id INTEGER NOT NULL REFERENCES runs(id),
    round INTEGER NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    passed INTEGER NOT NULL,
    duration_sec REAL NOT NULL,
    PRIMARY KEY (run_id, round, name)
);

CREATE TABLE rounds (
    run_id INTEGER NOT NULL REFERENCES runs(id),
    round INTEGER NOT NULL,
    agent_rc INTEGER NOT NULL,
    agent_timed_out INTEGER NOT NULL,
    agent_sec REAL NOT NULL,
    gates_passed INTEGER,
    PRIMARY KEY (run_id, round)
);

CREATE TABLE runs (
    id INTEGER PRIMARY KEY,
    intent_title TEXT NOT NULL,
    intent_digest TEXT NOT NULL,
    intent_text TEXT NOT NULL,
    has_checks INTEGER NOT NULL,
    vacuous_checks INTEGER NOT NULL DEFAULT 0,
    profile TEXT NOT NULL,
    branch TEXT,
    started_at REAL NOT NULL,
    finished_at REAL,
    outcome TEXT,
    rounds INTEGER NOT NULL DEFAULT 0,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    cost_usd REAL,
    files_changed INTEGER,
    lines_changed INTEGER,
    pushed_sha TEXT,
    pr_url TEXT,
    pr_state TEXT,
    hand_edit_lines INTEGER,
    cleaned_at REAL,
    reviewer_profile TEXT,
    holdout_tests INTEGER,
    holdout_failures INTEGER,
    holdout_errors INTEGER,
    holdout_retried INTEGER NOT NULL DEFAULT 0,
    review_findings INTEGER,
    review_hit INTEGER,
    holdout_note TEXT,
    holdout_withdrawn INTEGER NOT NULL DEFAULT 0,
    review_passes INTEGER NOT NULL DEFAULT 0,
    review_fix_rounds INTEGER NOT NULL DEFAULT 0,
    review_fix_resolved INTEGER,
    intent_path TEXT,
    protected_changed TEXT,
    auto_merge TEXT
);

CREATE TABLE usage (
    run_id INTEGER NOT NULL REFERENCES runs(id),
    role TEXT NOT NULL,
    round INTEGER NOT NULL,
    profile TEXT NOT NULL,
    model TEXT,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cost_usd REAL
);
