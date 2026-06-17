-- ============================================================================
-- ReplenAI Database Schema
-- TODO: Replace database name / connection details in server/config/db.js
-- Run: psql -U <user> -d <your_db_name> -f schema.sql
-- ============================================================================

-- ─── Stores ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stores (
    store_id    VARCHAR(50) PRIMARY KEY,
    store_name  VARCHAR(100) NOT NULL,
    region      VARCHAR(50)
);

-- ─── Distribution Centers ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS distribution_centers (
    dc_id       VARCHAR(50) PRIMARY KEY,
    dc_name     VARCHAR(100) NOT NULL,
    region      VARCHAR(50)
);

-- ─── DC Inventory (supports BR-05: DC Substitution) ────────────────────────
-- TODO: Replace table name "dc_inventory" if your DB uses a different name
-- Tracks how many units of a SKU are available at each distribution center.
CREATE TABLE IF NOT EXISTS dc_inventory (
    id          SERIAL PRIMARY KEY,
    dc_id       VARCHAR(50) REFERENCES distribution_centers(dc_id),
    sku_id      VARCHAR(50) NOT NULL,
    available_qty INTEGER NOT NULL DEFAULT 0,
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (dc_id, sku_id)
);

CREATE INDEX IF NOT EXISTS idx_dc_inventory_sku ON dc_inventory(sku_id);

-- ─── Inventory ─────────────────────────────────────────────────────────────
-- TODO: Replace table name "inventory" if your DB uses a different name
CREATE TABLE IF NOT EXISTS inventory (
    id                      SERIAL PRIMARY KEY,
    sku_id                  VARCHAR(50) NOT NULL,
    sku_name                VARCHAR(200) NOT NULL,
    store_id                VARCHAR(50) REFERENCES stores(store_id),
    on_hand_qty             INTEGER NOT NULL DEFAULT 0,
    safety_stock_qty        INTEGER NOT NULL DEFAULT 0,
    avg_daily_sales         NUMERIC(10,2) NOT NULL DEFAULT 0,
    last_replen_order_date  DATE,
    status                  VARCHAR(20) NOT NULL DEFAULT 'ok'
                            CHECK (status IN ('oos','critical','at-risk','ok')),
    primary_dc_id           VARCHAR(50) REFERENCES distribution_centers(dc_id),
    secondary_dc_id         VARCHAR(50) REFERENCES distribution_centers(dc_id),
    updated_at              TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (sku_id, store_id)
);

CREATE INDEX IF NOT EXISTS idx_inventory_status ON inventory(status);
CREATE INDEX IF NOT EXISTS idx_inventory_sku ON inventory(sku_id);

-- ─── Business Rules ────────────────────────────────────────────────────────
-- TODO: Replace table name "business_rules" if your DB uses a different name
CREATE TABLE IF NOT EXISTS business_rules (
    id          VARCHAR(10) PRIMARY KEY,         -- e.g. 'BR-01'
    name        VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    version     INTEGER NOT NULL DEFAULT 1,
    updated_by  VARCHAR(100) NOT NULL DEFAULT 'system',
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ─── Purchase Orders ───────────────────────────────────────────────────────
-- TODO: Replace table name "purchase_orders" if your DB uses a different name
CREATE TABLE IF NOT EXISTS purchase_orders (
    po_id           VARCHAR(20) PRIMARY KEY,      -- e.g. 'PO-A1B2C3'
    sku_id          VARCHAR(50) NOT NULL,
    store_id        VARCHAR(50) REFERENCES stores(store_id),
    order_qty       INTEGER NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','confirmed','shipped','cancelled')),
    dc_id           VARCHAR(50) REFERENCES distribution_centers(dc_id),
    rules_applied   TEXT[],                       -- array of rule IDs e.g. {BR-01,BR-02}
    agent_run_id    VARCHAR(30),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    confirmed_at    TIMESTAMP                     -- nullable, set when supplier confirms (future)
);

CREATE INDEX IF NOT EXISTS idx_po_sku ON purchase_orders(sku_id);
CREATE INDEX IF NOT EXISTS idx_po_run ON purchase_orders(agent_run_id);

-- ─── Agent Runs ────────────────────────────────────────────────────────────
-- TODO: Replace table name "agent_runs" if your DB uses a different name
CREATE TABLE IF NOT EXISTS agent_runs (
    run_id              VARCHAR(30) PRIMARY KEY,   -- e.g. 'RUN-A1B2C3D4'
    status              VARCHAR(20) NOT NULL DEFAULT 'running'
                        CHECK (status IN ('running','completed','failed')),
    skus_flagged        INTEGER DEFAULT 0,
    pos_created         INTEGER DEFAULT 0,
    active_rules_count  INTEGER DEFAULT 0,
    started_at          TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMP
);

-- ─── Agent Run Logs ────────────────────────────────────────────────────────
-- TODO: Replace table name "agent_run_logs" if your DB uses a different name
CREATE TABLE IF NOT EXISTS agent_run_logs (
    id          SERIAL PRIMARY KEY,
    run_id      VARCHAR(30) REFERENCES agent_runs(run_id) ON DELETE CASCADE,
    step        INTEGER NOT NULL,
    log_type    VARCHAR(20) NOT NULL,  -- info | warn | success | ai | error
    message     TEXT NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_logs_run ON agent_run_logs(run_id);

-- ─── Agent Audit Log ───────────────────────────────────────────────────────
-- TODO: Replace table name "audit_log" if your DB uses a different name
-- Schema per spec 5.3 — full per-action trace with Claude reasoning
CREATE TABLE IF NOT EXISTS audit_log (
    log_id          SERIAL PRIMARY KEY,
    agent_run_id    VARCHAR(30) REFERENCES agent_runs(run_id) ON DELETE CASCADE,
    step            INTEGER NOT NULL,                -- which agent step (1-6)
    sku_id          VARCHAR(50),                     -- affected SKU (nullable for rule-only entries)
    action_type     VARCHAR(50) NOT NULL,            -- create_po | resubmit_po | reroute_dc | escalate | toggle_rule
    action_detail   JSONB,                           -- full action payload
    rules_applied   JSONB,                           -- array of rule IDs that governed this action
    reasoning       TEXT,                            -- Claude's reasoning output (Step 4)
    changed_by      VARCHAR(100) DEFAULT 'system',
    "timestamp"     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_run ON audit_log(agent_run_id);
CREATE INDEX IF NOT EXISTS idx_audit_sku ON audit_log(sku_id);
