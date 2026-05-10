#!/usr/bin/env python3
"""
Fechon Tracker — database initializer.

Creates the full schema and loads realistic seed data:
  - 6 users across all 5 roles
  - 10 product categories
  - 10 Nigerian suppliers with contact details
  - 7 engineering projects (NLNG, SPDC, NNPC, Mobil, etc.)
  - 53 inventory items (pipes, cement, paint, cables, generators, PPE, etc.)
  - ~400 stock-in/stock-out transactions across the last 180 days
  - 3 sample pending purchase orders
  - Initial audit log entries

Usage:
    pip install psycopg2-binary
    # Set DATABASE_URL below, then:
    python3 init_db.py
"""
import os
import psycopg2
from datetime import datetime, timedelta
import random

# Replace with your Neon connection string, or set DATABASE_URL in your env.
DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require",
)

SCHEMA = """
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS purchase_orders CASCADE;
DROP TABLE IF EXISTS items CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;
DROP TABLE IF EXISTS projects CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password VARCHAR(120) NOT NULL,
    role VARCHAR(40) NOT NULL,
    department VARCHAR(80),
    phone VARCHAR(40),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE suppliers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    contact_person VARCHAR(120),
    email VARCHAR(160),
    phone VARCHAR(40),
    address TEXT,
    rating NUMERIC(3,1),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    client VARCHAR(160),
    location VARCHAR(200),
    manager VARCHAR(120),
    status VARCHAR(40) DEFAULT 'active',
    start_date DATE,
    end_date DATE,
    budget NUMERIC(14,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    description TEXT
);

CREATE TABLE items (
    id SERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category_id INTEGER REFERENCES categories(id),
    supplier_id INTEGER REFERENCES suppliers(id),
    unit VARCHAR(40),
    unit_cost NUMERIC(12,2) DEFAULT 0,
    current_stock NUMERIC(12,2) DEFAULT 0,
    reorder_point NUMERIC(12,2) DEFAULT 0,
    reorder_qty NUMERIC(12,2) DEFAULT 0,
    location VARCHAR(120),
    abc_class CHAR(1) DEFAULT 'C',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE transactions (
    id SERIAL PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES items(id),
    type VARCHAR(20) NOT NULL,
    quantity NUMERIC(12,2) NOT NULL,
    unit_cost NUMERIC(12,2),
    project_id INTEGER REFERENCES projects(id),
    supplier_id INTEGER REFERENCES suppliers(id),
    user_id INTEGER REFERENCES users(id),
    reference VARCHAR(80),
    notes TEXT,
    status VARCHAR(30) DEFAULT 'completed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchase_orders (
    id SERIAL PRIMARY KEY,
    po_number VARCHAR(40) NOT NULL UNIQUE,
    item_id INTEGER NOT NULL REFERENCES items(id),
    supplier_id INTEGER REFERENCES suppliers(id),
    quantity NUMERIC(12,2) NOT NULL,
    unit_cost NUMERIC(12,2),
    total_cost NUMERIC(14,2),
    status VARCHAR(30) DEFAULT 'pending',
    created_by INTEGER REFERENCES users(id),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    received_at TIMESTAMP
);

CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(80) NOT NULL,
    entity VARCHAR(40),
    entity_id INTEGER,
    details TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_transactions_item ON transactions(item_id);
CREATE INDEX idx_transactions_project ON transactions(project_id);
CREATE INDEX idx_transactions_date ON transactions(created_at DESC);
CREATE INDEX idx_items_category ON items(category_id);
CREATE INDEX idx_audit_user ON audit_logs(user_id);
"""

USERS = [
    ("Engr. Adewale Okonkwo", "adewale@fechon.com", "admin123", "admin", "Executive", "+234-803-555-0101"),
    ("Chinonso Okafor", "chinonso@fechon.com", "manager123", "manager", "Operations", "+234-805-555-0102"),
    ("Funmi Adebayo", "funmi@fechon.com", "store123", "storekeeper", "Warehouse", "+234-806-555-0103"),
    ("Tunde Bello", "tunde@fechon.com", "store123", "storekeeper", "Warehouse", "+234-807-555-0104"),
    ("Ngozi Eze", "ngozi@fechon.com", "procure123", "procurement", "Procurement", "+234-808-555-0105"),
    ("Jeremiah Daniel", "jeremiah@fechon.com", "admin123", "admin", "IT", "+234-809-555-0106"),
]

CATEGORIES = [
    ("Pipes & Fittings", "Steel pipes, PVC, valves, elbows, tees, flanges"),
    ("Construction Materials", "Cement, sand, gravel, reinforcement bars, blocks"),
    ("Paints & Coatings", "Industrial paint, primers, anti-corrosion coatings for tanks"),
    ("Electrical", "Cables, conduits, switches, panels, transformers"),
    ("Mechanical Equipment", "Pumps, motors, compressors, generators"),
    ("Safety Equipment", "PPE, helmets, gloves, harnesses, fire extinguishers"),
    ("Tools & Hardware", "Hand tools, power tools, fasteners, consumables"),
    ("Welding & Fabrication", "Electrodes, welding gas, welding machines, cutting discs"),
    ("Water Treatment", "Filters, chemicals, pumps, borehole equipment"),
    ("Office & Admin", "Stationery, IT equipment, furniture"),
]

SUPPLIERS = [
    ("Lagos Steel & Pipe Industries", "Mr. Olumide Ajayi", "sales@lagossteel.com", "+234-803-441-2210", "Plot 14, Industrial Way, Apapa, Lagos", 4.5),
    ("Dangote Cement Plc", "Mrs. Patience Yakubu", "orders@dangotecement.com", "+234-802-770-1100", "Union Marble House, Marina, Lagos", 4.8),
    ("Crown Paints Nigeria Ltd", "Mr. Ibrahim Sani", "industrial@crownpaints.ng", "+234-805-220-9900", "Km 16 Ikorodu Road, Ojota, Lagos", 4.2),
    ("PortHarcourt Electrical Supplies", "Mr. Emeka Nwosu", "info@phelectrical.com", "+234-806-118-3300", "12 Aba Road, Port Harcourt", 4.0),
    ("Niger Engineering Equipment", "Engr. Hassan Bello", "sales@nigerengineering.com.ng", "+234-807-552-7700", "Trans-Amadi Industrial Layout, PH", 4.6),
    ("SafetyFirst Africa Ltd", "Ms. Aisha Mohammed", "orders@safetyfirstng.com", "+234-808-336-4400", "Plot 22, Lekki Phase 1, Lagos", 4.7),
    ("ABC Hardware Supplies", "Mr. Chidi Okoro", "abc@abchardware.ng", "+234-809-440-1500", "47 Trans-Amadi Industrial Layout, PH", 3.8),
    ("Weldtech Industrial", "Mr. Yusuf Mahmud", "info@weldtech.ng", "+234-810-228-6600", "Industrial Estate, Onne, Rivers", 4.3),
    ("AquaPure Water Tech", "Mrs. Bola Adeniji", "sales@aquapure.ng", "+234-811-557-8800", "Plot 5, Ikeja Industrial Estate", 4.4),
    ("Office Mart Nigeria", "Mr. Sola Akinwale", "orders@officemart.com.ng", "+234-812-661-2200", "23 Allen Avenue, Ikeja, Lagos", 4.1),
]

PROJECTS = [
    ("FCN-2026-001", "Bonny Terminal Tank Repainting", "NLNG", "Bonny Island, Rivers State", "Engr. Adewale Okonkwo", "active", "2026-01-15", "2026-08-30", 245000000),
    ("FCN-2026-002", "Trans-Niger Pipeline Civil Works", "SPDC", "Ogale, Eleme, Rivers", "Chinonso Okafor", "active", "2026-02-20", "2026-12-15", 580000000),
    ("FCN-2026-003", "Onne Port Borehole Installation", "Onne Oil & Gas FZE", "Onne, Rivers State", "Chinonso Okafor", "active", "2026-03-10", "2026-06-30", 78500000),
    ("FCN-2026-004", "Eleme Refinery Storage Upgrade", "NNPC", "Eleme, Rivers State", "Engr. Adewale Okonkwo", "active", "2026-04-01", "2027-01-20", 1250000000),
    ("FCN-2025-018", "PH Refinery Water Treatment Plant", "PHRC", "Port Harcourt", "Chinonso Okafor", "completed", "2025-06-12", "2026-02-28", 320000000),
    ("FCN-2026-005", "Bayelsa Township Pipeline", "Bayelsa State Govt", "Yenagoa, Bayelsa", "Engr. Adewale Okonkwo", "planning", "2026-06-01", "2027-03-30", 410000000),
    ("FCN-2025-022", "Akwa Ibom Storage Tank Maintenance", "Mobil Producing", "Eket, Akwa Ibom", "Chinonso Okafor", "completed", "2025-09-05", "2026-01-10", 156000000),
]

# (code, name, description, category_idx, supplier_idx, unit, unit_cost,
#  current_stock, reorder_point, reorder_qty, location, abc)
ITEMS = [
    ("PIP-001", "Steel Pipe Schedule 40 - 2\"", "Carbon steel seamless pipe, 2-inch diameter, 6m length", 0, 0, "length", 18500, 145, 50, 100, "Warehouse A - Rack 1", "A"),
    ("PIP-002", "Steel Pipe Schedule 80 - 4\"", "Carbon steel seamless pipe, 4-inch diameter, 6m length", 0, 0, "length", 42000, 38, 25, 60, "Warehouse A - Rack 2", "A"),
    ("PIP-003", "PVC Pipe 4\" Class D", "Pressure-rated PVC pipe, 4-inch, 6m length", 0, 0, "length", 6800, 220, 80, 150, "Warehouse A - Rack 5", "B"),
    ("PIP-004", "Gate Valve 2\" Cast Iron", "Heavy duty cast iron gate valve, flanged", 0, 0, "pcs", 28500, 18, 10, 20, "Warehouse A - Bin 12", "A"),
    ("PIP-005", "Ball Valve 1/2\" Brass", "Quarter-turn brass ball valve, threaded", 0, 0, "pcs", 3200, 7, 25, 100, "Warehouse A - Bin 14", "C"),
    ("PIP-006", "Elbow 90° 2\" Steel", "Forged steel 90-degree elbow, butt-weld", 0, 0, "pcs", 4500, 84, 30, 60, "Warehouse A - Bin 8", "B"),
    ("PIP-007", "Flange 4\" 150# RF", "ASME B16.5 raised face flange, slip-on", 0, 0, "pcs", 12500, 56, 20, 40, "Warehouse A - Bin 9", "B"),
    ("PIP-008", "Tee 3\" Carbon Steel", "Butt-weld equal tee fitting", 0, 0, "pcs", 6800, 32, 15, 30, "Warehouse A - Bin 10", "C"),
    ("CON-001", "Portland Cement 50kg", "Dangote 3X Portland cement bag", 1, 1, "bag", 6200, 1240, 300, 500, "Warehouse B - Bay 1", "A"),
    ("CON-002", "Reinforcement Bar 16mm", "Y16 high-tensile steel rebar, 12m length", 1, 0, "length", 14800, 380, 100, 250, "Warehouse B - Yard 2", "A"),
    ("CON-003", "Reinforcement Bar 12mm", "Y12 high-tensile steel rebar, 12m length", 1, 0, "length", 9200, 425, 150, 300, "Warehouse B - Yard 2", "A"),
    ("CON-004", "Sharp Sand", "Washed sharp sand for concrete works", 1, None, "ton", 18000, 45, 20, 50, "Yard - Stockpile 1", "B"),
    ("CON-005", "Crushed Granite 3/4\"", "Crushed stone aggregate", 1, None, "ton", 22000, 38, 25, 60, "Yard - Stockpile 2", "B"),
    ("CON-006", "Binding Wire 1.6mm", "Galvanized binding wire for rebar", 1, 0, "kg", 1850, 12, 50, 100, "Warehouse B - Bin 3", "C"),
    ("PNT-001", "Epoxy Tank Paint - Grey 20L", "Two-component epoxy coating for storage tanks", 2, 2, "pail", 145000, 24, 15, 30, "Paint Store - Shelf A", "A"),
    ("PNT-002", "Zinc Primer 20L", "Anti-corrosion zinc-rich primer", 2, 2, "pail", 98000, 18, 10, 20, "Paint Store - Shelf A", "A"),
    ("PNT-003", "Polyurethane Topcoat - White 20L", "UV-resistant polyurethane finish", 2, 2, "pail", 165000, 6, 8, 15, "Paint Store - Shelf B", "A"),
    ("PNT-004", "Thinner Industrial 5L", "Solvent thinner for industrial coatings", 2, 2, "can", 8500, 84, 30, 60, "Paint Store - Shelf C", "C"),
    ("PNT-005", "Paint Brush 4\"", "Premium nylon bristle brush", 2, 6, "pcs", 1850, 145, 50, 100, "Tool Store - Drawer 4", "C"),
    ("PNT-006", "Paint Roller Kit", "9-inch roller with tray and sleeve", 2, 6, "set", 4200, 38, 20, 40, "Tool Store - Drawer 4", "C"),
    ("ELE-001", "Armoured Cable 4-core 16mm²", "PVC/SWA/PVC armoured power cable", 3, 3, "meter", 4800, 850, 200, 500, "Electrical Store - Reel 1", "A"),
    ("ELE-002", "Single Core Cable 2.5mm²", "PVC insulated copper cable", 3, 3, "meter", 480, 2400, 500, 1000, "Electrical Store - Reel 2", "B"),
    ("ELE-003", "MCB 32A Single Pole", "Miniature circuit breaker, type C", 3, 3, "pcs", 2800, 18, 30, 80, "Electrical Store - Bin 5", "C"),
    ("ELE-004", "Conduit Pipe 25mm PVC", "Heavy gauge PVC electrical conduit", 3, 3, "length", 1850, 240, 80, 150, "Electrical Store - Rack 3", "C"),
    ("ELE-005", "Junction Box IP65 200x200", "Weatherproof outdoor junction box", 3, 3, "pcs", 6500, 32, 20, 40, "Electrical Store - Bin 6", "C"),
    ("MEC-001", "Centrifugal Pump 5HP", "Industrial water pump, single-stage", 4, 4, "pcs", 285000, 4, 3, 6, "Heavy Equipment Bay", "A"),
    ("MEC-002", "Diesel Generator 25KVA", "Soundproof diesel generator set", 4, 4, "pcs", 4850000, 2, 2, 3, "Generator Yard", "A"),
    ("MEC-003", "Submersible Pump 3HP", "Borehole submersible pump", 4, 4, "pcs", 165000, 5, 4, 8, "Heavy Equipment Bay", "A"),
    ("MEC-004", "Air Compressor 50L", "Belt-drive 2HP air compressor", 4, 4, "pcs", 425000, 3, 2, 4, "Tool Yard", "A"),
    ("SAF-001", "Safety Helmet White", "Hard hat with chin strap, ANSI Z89.1", 5, 5, "pcs", 4500, 84, 30, 80, "PPE Store - Shelf 1", "B"),
    ("SAF-002", "Safety Boots Size 42", "Steel-toe rigger boots", 5, 5, "pair", 18500, 28, 20, 40, "PPE Store - Shelf 2", "B"),
    ("SAF-003", "Safety Goggles", "Anti-fog impact-resistant goggles", 5, 5, "pcs", 3200, 56, 30, 60, "PPE Store - Shelf 3", "C"),
    ("SAF-004", "Full-body Harness", "Double-lanyard fall arrest harness", 5, 5, "pcs", 28500, 12, 8, 15, "PPE Store - Cabinet 1", "A"),
    ("SAF-005", "Fire Extinguisher 6kg DCP", "Dry chemical powder fire extinguisher", 5, 5, "pcs", 18500, 14, 8, 15, "Safety Store - Rack 1", "B"),
    ("SAF-006", "High-Vis Vest", "Class 2 reflective safety vest", 5, 5, "pcs", 2800, 122, 50, 100, "PPE Store - Shelf 4", "C"),
    ("SAF-007", "Cut-Resistant Gloves", "Level 5 cut-resistant gloves", 5, 5, "pair", 2200, 86, 40, 100, "PPE Store - Shelf 5", "C"),
    ("TOL-001", "Angle Grinder 4.5\"", "750W professional angle grinder", 6, 6, "pcs", 24500, 12, 6, 12, "Tool Store - Cabinet A", "B"),
    ("TOL-002", "Cordless Drill 18V", "Battery drill with two batteries", 6, 6, "pcs", 65000, 8, 4, 8, "Tool Store - Cabinet A", "B"),
    ("TOL-003", "Pipe Wrench 24\"", "Heavy duty Stillson pipe wrench", 6, 6, "pcs", 12500, 18, 8, 15, "Tool Store - Drawer 6", "C"),
    ("TOL-004", "Hex Bolt M16x80 8.8", "High-tensile hex bolt with nut and washer", 6, 6, "pcs", 480, 1240, 300, 800, "Hardware Store - Bin 12", "C"),
    ("TOL-005", "Cutting Disc 4.5\" Metal", "Reinforced grinding/cutting disc", 6, 7, "pcs", 850, 320, 100, 250, "Tool Store - Box 3", "C"),
    ("WLD-001", "Welding Electrode E6013 3.2mm", "General purpose welding electrode, 5kg pack", 7, 7, "pack", 18500, 42, 20, 50, "Welding Store - Cabinet 1", "B"),
    ("WLD-002", "Welding Electrode E7018 3.2mm", "Low-hydrogen welding electrode, 5kg pack", 7, 7, "pack", 24500, 24, 15, 30, "Welding Store - Cabinet 1", "B"),
    ("WLD-003", "Argon Gas Cylinder", "99.99% pure argon, 7m³ cylinder", 7, 7, "cyl", 85000, 8, 6, 10, "Gas Storage Bay", "A"),
    ("WLD-004", "Welding Machine 400A", "Inverter MMA welding machine", 7, 7, "pcs", 385000, 3, 2, 4, "Welding Store - Shelf 1", "A"),
    ("WLD-005", "Welding Helmet Auto-Dark", "Auto-darkening welding helmet", 7, 7, "pcs", 32000, 6, 4, 8, "Welding Store - Shelf 2", "B"),
    ("WAT-001", "Sediment Filter 10\" 5µm", "Polypropylene sediment cartridge", 8, 8, "pcs", 4500, 32, 20, 50, "Water Treatment Store", "C"),
    ("WAT-002", "Carbon Filter 10\"", "Activated carbon water filter cartridge", 8, 8, "pcs", 6800, 24, 15, 40, "Water Treatment Store", "C"),
    ("WAT-003", "RO Membrane 4040", "Reverse osmosis membrane, 4x40 inches", 8, 8, "pcs", 145000, 3, 2, 4, "Water Treatment Store", "A"),
    ("WAT-004", "Chlorine Tablets 200g", "Pool chlorine sanitizer tablets", 8, 8, "kg", 5500, 18, 10, 30, "Chemical Store", "C"),
    ("WAT-005", "Borehole Casing Pipe 4\"", "uPVC borehole casing, 3m length", 8, 8, "length", 28500, 22, 15, 30, "Yard - Borehole Materials", "B"),
    ("OFC-001", "A4 Printing Paper 80gsm", "500-sheet ream", 9, 9, "ream", 8500, 84, 30, 60, "Office Supplies Cabinet", "C"),
    ("OFC-002", "HP LaserJet Toner 26A", "Black laser printer toner cartridge", 9, 9, "pcs", 65000, 4, 3, 6, "Office Supplies Cabinet", "B"),
]


def generate_transactions(item_ids, project_ids, supplier_ids, user_ids):
    transactions = []
    base_date = datetime.now() - timedelta(days=180)

    for i, item_id in enumerate(item_ids):
        for j in range(random.randint(2, 5)):
            day_offset = random.randint(0, 175)
            t_date = base_date + timedelta(days=day_offset, hours=random.randint(8, 17))
            qty = random.randint(20, 200)
            transactions.append({
                'item_id': item_id, 'type': 'stock_in', 'quantity': qty,
                'project_id': None, 'supplier_id': random.choice(supplier_ids),
                'user_id': random.choice([3, 4]), 'reference': f'GRN-{2025000+i*5+j}',
                'notes': 'Goods received from supplier', 'status': 'completed', 'created_at': t_date,
            })

    active_projects = project_ids[:5]
    for i, item_id in enumerate(item_ids):
        for j in range(random.randint(3, 8)):
            day_offset = random.randint(0, 175)
            t_date = base_date + timedelta(days=day_offset, hours=random.randint(8, 17))
            qty = random.randint(5, 50)
            transactions.append({
                'item_id': item_id, 'type': 'stock_out', 'quantity': qty,
                'project_id': random.choice(active_projects), 'supplier_id': None,
                'user_id': random.choice([3, 4]), 'reference': f'SIN-{2025500+i*8+j}',
                'notes': 'Material issued for project use', 'status': 'completed', 'created_at': t_date,
            })

    for _ in range(25):
        item_id = random.choice(item_ids)
        is_in = random.random() < 0.4
        t_date = datetime.now() - timedelta(days=random.randint(0, 6), hours=random.randint(0, 23))
        transactions.append({
            'item_id': item_id, 'type': 'stock_in' if is_in else 'stock_out',
            'quantity': random.randint(5, 80),
            'project_id': None if is_in else random.choice(active_projects),
            'supplier_id': random.choice(supplier_ids) if is_in else None,
            'user_id': random.choice([3, 4]),
            'reference': f'{"GRN" if is_in else "SIN"}-{2026100+random.randint(0,99)}',
            'notes': 'Recent transaction', 'status': 'completed', 'created_at': t_date,
        })

    return transactions


def main():
    print(f"Connecting to {DATABASE_URL.split('@')[-1].split('/')[0]}...")
    conn = psycopg2.connect(DATABASE_URL)
    conn.autocommit = False
    cur = conn.cursor()

    print("Creating schema...")
    cur.execute(SCHEMA)

    print("Inserting users...")
    user_ids = []
    for u in USERS:
        cur.execute(
            "INSERT INTO users (name, email, password, role, department, phone) VALUES (%s,%s,%s,%s,%s,%s) RETURNING id", u)
        user_ids.append(cur.fetchone()[0])

    print("Inserting categories...")
    cat_ids = []
    for c in CATEGORIES:
        cur.execute("INSERT INTO categories (name, description) VALUES (%s,%s) RETURNING id", c)
        cat_ids.append(cur.fetchone()[0])

    print("Inserting suppliers...")
    sup_ids = []
    for s in SUPPLIERS:
        cur.execute(
            "INSERT INTO suppliers (name, contact_person, email, phone, address, rating) VALUES (%s,%s,%s,%s,%s,%s) RETURNING id", s)
        sup_ids.append(cur.fetchone()[0])

    print("Inserting projects...")
    proj_ids = []
    for p in PROJECTS:
        cur.execute(
            "INSERT INTO projects (code, name, client, location, manager, status, start_date, end_date, budget) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id", p)
        proj_ids.append(cur.fetchone()[0])

    print(f"Inserting {len(ITEMS)} items...")
    item_ids = []
    for it in ITEMS:
        code, name, desc, cat_idx, sup_idx, unit, cost, stock, reorder, qty, loc, abc = it
        cat_id = cat_ids[cat_idx] if cat_idx is not None else None
        sup_id = sup_ids[sup_idx] if sup_idx is not None else None
        cur.execute(
            """INSERT INTO items (code, name, description, category_id, supplier_id, unit, unit_cost,
                                  current_stock, reorder_point, reorder_qty, location, abc_class)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id""",
            (code, name, desc, cat_id, sup_id, unit, cost, stock, reorder, qty, loc, abc))
        item_ids.append(cur.fetchone()[0])

    print(f"Generating transactions for {len(item_ids)} items...")
    transactions = generate_transactions(item_ids, proj_ids, sup_ids, user_ids)
    for t in transactions:
        cur.execute(
            """INSERT INTO transactions (item_id, type, quantity, project_id, supplier_id, user_id, reference, notes, status, created_at)
               VALUES (%(item_id)s, %(type)s, %(quantity)s, %(project_id)s, %(supplier_id)s, %(user_id)s, %(reference)s, %(notes)s, %(status)s, %(created_at)s)""", t)

    print("Creating sample purchase orders...")
    low_stock_items = [(2, 0, 7, 100, 3200), (4, 0, 18, 20, 28500), (13, 2, 6, 15, 165000)]
    po_num = 10001
    for item_idx, sup_idx, current, reorder_qty, cost in low_stock_items:
        cur.execute(
            """INSERT INTO purchase_orders (po_number, item_id, supplier_id, quantity, unit_cost, total_cost, status, created_by, notes)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (f"PO-{po_num}", item_ids[item_idx], sup_ids[sup_idx], reorder_qty, cost,
             reorder_qty * cost, 'pending', user_ids[4], 'Auto-generated from low stock alert'))
        po_num += 1

    print("Adding audit log entries...")
    audit_actions = [
        (1, 'login', 'user', 1, 'Admin logged in'),
        (3, 'create_transaction', 'transaction', None, 'Stock-in: 50 bags cement'),
        (3, 'create_transaction', 'transaction', None, 'Stock-out: 20 lengths rebar to FCN-2026-002'),
        (2, 'approve_po', 'purchase_order', 1, 'Approved PO-10001'),
        (5, 'create_item', 'item', None, 'Added new item: Steel Pipe Schedule 80'),
        (1, 'login', 'user', 1, 'Admin logged in'),
        (4, 'cycle_count', 'item', None, 'Cycle count completed for Pipes section'),
    ]
    for ua in audit_actions:
        cur.execute(
            "INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (%s,%s,%s,%s,%s)",
            (user_ids[ua[0]-1], ua[1], ua[2], ua[3], ua[4]))

    print("Recomputing stock levels from transactions...")
    cur.execute("""
        UPDATE items SET current_stock = (
            SELECT COALESCE(SUM(CASE WHEN type='stock_in' THEN quantity ELSE -quantity END), 0)
            FROM transactions WHERE transactions.item_id = items.id
        )
    """)
    cur.execute("UPDATE items SET current_stock = GREATEST(current_stock, reorder_point * 0.5) WHERE current_stock < 0")

    conn.commit()
    cur.close()
    conn.close()
    print("✓ Database initialized successfully")


if __name__ == '__main__':
    main()
