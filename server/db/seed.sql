-- ============================================================================
-- ReplenAI Seed Data — mirrors the mock data used in the React POC
-- Run AFTER schema.sql: psql -U <user> -d <your_db_name> -f seed.sql
-- ============================================================================

-- ─── Stores ────────────────────────────────────────────────────────────────
INSERT INTO stores (store_id, store_name, region) VALUES
    ('Store #1042', 'Downtown Flagship', 'North'),
    ('Store #2089', 'Eastside Market',   'East'),
    ('Store #3317', 'Westfield Plaza',   'West')
ON CONFLICT (store_id) DO NOTHING;

-- ─── Distribution Centers ──────────────────────────────────────────────────
INSERT INTO distribution_centers (dc_id, dc_name, region) VALUES
    ('DC-NORTH', 'North Distribution Center', 'North'),
    ('DC-EAST',  'East Distribution Center',  'East'),
    ('DC-SOUTH', 'South Distribution Center', 'South'),
    ('DC-WEST',  'West Distribution Center',  'West')
ON CONFLICT (dc_id) DO NOTHING;

-- ─── Inventory ─────────────────────────────────────────────────────────────
INSERT INTO inventory (sku_id, sku_name, store_id, on_hand_qty, safety_stock_qty, avg_daily_sales, last_replen_order_date, status, primary_dc_id, secondary_dc_id) VALUES
    ('SKU-1042', 'Organic Whole Milk 1L',      'Store #1042', 0,  24, 18.4, NULL,         'oos',      'DC-NORTH', 'DC-EAST'),
    ('SKU-2187', 'Greek Yogurt 500g',          'Store #1042', 6,  30, 12.1, '2026-05-22', 'oos',      'DC-NORTH', 'DC-WEST'),
    ('SKU-3301', 'Free Range Eggs 12pk',       'Store #2089', 14, 36, 22.0, '2026-05-28', 'critical', 'DC-EAST',  'DC-SOUTH'),
    ('SKU-4450', 'Sourdough Bread Loaf',       'Store #2089', 9,  20, 9.5,  '2026-06-01', 'critical', 'DC-EAST',  'DC-NORTH'),
    ('SKU-5512', 'Cheddar Cheese 400g',        'Store #3317', 22, 40, 14.8, '2026-06-05', 'critical', 'DC-WEST',  'DC-SOUTH'),
    ('SKU-6634', 'Premium Orange Juice 1L',    'Store #1042', 35, 50, 16.2, '2026-06-07', 'at-risk',  'DC-NORTH', 'DC-EAST'),
    ('SKU-7720', 'Butter Unsalted 250g',       'Store #2089', 28, 35, 8.3,  '2026-06-08', 'at-risk',  'DC-SOUTH', 'DC-WEST'),
    ('SKU-8891', 'Sparkling Water 6pk',        'Store #3317', 44, 48, 11.7, '2026-06-09', 'at-risk',  'DC-WEST',  'DC-NORTH'),
    ('SKU-9003', 'Whole Grain Pasta 500g',     'Store #3317', 80, 30, 5.2,  '2026-06-10', 'ok',       'DC-SOUTH', 'DC-EAST'),
    ('SKU-0115', 'Extra Virgin Olive Oil 500ml','Store #1042', 55, 20, 4.1, '2026-06-09', 'ok',       'DC-NORTH', 'DC-SOUTH')
ON CONFLICT (sku_id, store_id) DO NOTHING;

-- ─── Business Rules ────────────────────────────────────────────────────────
INSERT INTO business_rules (id, name, description, is_active, version, updated_by, updated_at) VALUES
    ('BR-01', 'Safety Stock Floor',
     'Minimum order qty must restore on-hand to 2x safety stock. Formula: orderQty = max(0, (safetyStock x 2) - onHand) + (avgDailySales x leadTimeDays)',
     TRUE, 1, 'system', '2026-06-01'),
    ('BR-02', 'Lead Time Buffer',
     'Add 2 calendar days to all supplier lead times to account for variability. Applied at order quantity calculation time.',
     TRUE, 1, 'system', '2026-06-01'),
    ('BR-03', 'OOS Priority Allocation',
     'Items with status = oos receive priority in DC allocation queue over critical and at-risk items.',
     TRUE, 2, 'maggie.singh', '2026-06-05'),
    ('BR-04', 'Stale PO Resubmit',
     'Cancel and resubmit any PO older than 14 days with no supplier confirmation. Log original PO ID in audit trail.',
     TRUE, 1, 'system', '2026-06-01'),
    ('BR-05', 'DC Substitution',
     'If primary DC has fewer than 5 units of the SKU, automatically route to secondary DC. Requires secondaryDcId in store config.',
     TRUE, 1, 'system', '2026-06-01'),
    ('BR-06', 'Velocity Recalculation',
     'Recalculate avgDailySales using last 14 days of sales data before determining order quantity (not stored average).',
     TRUE, 3, 'maggie.singh', '2026-06-08')
ON CONFLICT (id) DO NOTHING;

-- ─── DC Inventory (supports BR-05: DC Substitution) ─────────────────────────
-- SKU-1042 and SKU-3301 deliberately have <5 units at their primary DC,
-- so BR-05 triggers and reroutes to the secondary DC during the agent run.
INSERT INTO dc_inventory (dc_id, sku_id, available_qty) VALUES
    ('DC-NORTH', 'SKU-1042', 2),    -- below threshold -> reroute to DC-EAST
    ('DC-EAST',  'SKU-1042', 120),
    ('DC-NORTH', 'SKU-2187', 80),
    ('DC-EAST',  'SKU-3301', 3),    -- below threshold -> reroute to DC-SOUTH
    ('DC-SOUTH', 'SKU-3301', 95),
    ('DC-EAST',  'SKU-4450', 60),
    ('DC-WEST',  'SKU-5512', 70),
    ('DC-NORTH', 'SKU-6634', 90),
    ('DC-SOUTH', 'SKU-7720', 55),
    ('DC-WEST',  'SKU-8891', 40),
    ('DC-SOUTH', 'SKU-9003', 100),
    ('DC-NORTH', 'SKU-0115', 65)
ON CONFLICT (dc_id, sku_id) DO NOTHING;
