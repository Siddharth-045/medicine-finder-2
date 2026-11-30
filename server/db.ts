import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'medicine_finder.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('customer', 'pharmacy_owner', 'admin')) DEFAULT 'customer',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS pharmacies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      license_number TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      opening_hours TEXT NOT NULL DEFAULT '08:00 AM - 10:00 PM',
      approval_status TEXT NOT NULL CHECK(approval_status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_pharmacies_status ON pharmacies(approval_status);
    CREATE INDEX IF NOT EXISTS idx_pharmacies_city_pin ON pharmacies(city, pin_code);

    CREATE TABLE IF NOT EXISTS pharmacy_owners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      pharmacy_id INTEGER NOT NULL UNIQUE,
      owner_name TEXT NOT NULL,
      designation TEXT NOT NULL DEFAULT 'Managing Pharmacist',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      generic_name TEXT NOT NULL,
      salt_composition TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      dosage_form TEXT NOT NULL,
      strength TEXT NOT NULL,
      packaging TEXT NOT NULL DEFAULT 'Strip of 10 tablets',
      category TEXT NOT NULL,
      prescription_required INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(name, brand_name, strength, dosage_form)
    );

    CREATE INDEX IF NOT EXISTS idx_medicines_name ON medicines(name);
    CREATE INDEX IF NOT EXISTS idx_medicines_generic ON medicines(generic_name);
    CREATE INDEX IF NOT EXISTS idx_medicines_category ON medicines(category);

    CREATE TABLE IF NOT EXISTS pharmacy_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pharmacy_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      price REAL NOT NULL CHECK(price >= 0),
      quantity INTEGER NOT NULL CHECK(quantity >= 0),
      availability_status TEXT NOT NULL CHECK(availability_status IN ('in_stock', 'low_stock', 'out_of_stock', 'unknown')) DEFAULT 'in_stock',
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      last_updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE,
      UNIQUE(pharmacy_id, medicine_id)
    );

    CREATE INDEX IF NOT EXISTS idx_inventory_medicine ON pharmacy_inventory(medicine_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_pharmacy ON pharmacy_inventory(pharmacy_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_status ON pharmacy_inventory(availability_status);

    CREATE TABLE IF NOT EXISTS user_search_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      query TEXT NOT NULL,
      results_count INTEGER NOT NULL DEFAULT 0,
      searched_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_search_history_user ON user_search_history(user_id, searched_at DESC);

    CREATE TABLE IF NOT EXISTS favourite_medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE,
      UNIQUE(user_id, medicine_id)
    );

    CREATE TABLE IF NOT EXISTS recently_viewed_medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE,
      UNIQUE(user_id, medicine_id)
    );

    CREATE TABLE IF NOT EXISTS inventory_update_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inventory_id INTEGER,
      pharmacy_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      updated_by_user_id INTEGER NOT NULL,
      action_type TEXT NOT NULL CHECK(action_type IN ('create', 'update', 'delete')) DEFAULT 'update',
      previous_price REAL,
      new_price REAL,
      previous_quantity INTEGER,
      new_quantity INTEGER,
      previous_status TEXT,
      new_status TEXT,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE,
      FOREIGN KEY (updated_by_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pharmacy_approval_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pharmacy_id INTEGER NOT NULL,
      submitted_by_user_id INTEGER NOT NULL,
      reviewed_by_user_id INTEGER,
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
      review_notes TEXT,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
      FOREIGN KEY (submitted_by_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER,
      details_json TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS data_inaccuracy_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_user_id INTEGER,
      pharmacy_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      issue_type TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('open', 'resolved', 'dismissed')) DEFAULT 'open',
      admin_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      FOREIGN KEY (reporter_user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      requested_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Future-Ready Ordering Architecture Tables (Inactive in v1 Discovery Release)
    CREATE TABLE IF NOT EXISTS future_carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS future_cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cart_id INTEGER NOT NULL,
      pharmacy_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      FOREIGN KEY (cart_id) REFERENCES future_carts(id) ON DELETE CASCADE,
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS future_prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      file_reference TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending',
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS future_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      pharmacy_id INTEGER NOT NULL,
      prescription_id INTEGER,
      total_amount REAL NOT NULL,
      order_status TEXT NOT NULL DEFAULT 'draft',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      delivery_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
      FOREIGN KEY (prescription_id) REFERENCES future_prescriptions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS future_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES future_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
    );
  `);

  seedDemonstrationData();
}

function seedDemonstrationData(): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existingUsers.count > 0) {
    return;
  }

  const customerHash = bcrypt.hashSync('DemoPass@123', 10);
  const ownerHash = bcrypt.hashSync('DemoPass@123', 10);
  const adminHash = bcrypt.hashSync('AdminPass@123', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_demo)
    VALUES (?, ?, ?, ?, ?, 1, 1)
  `);

  const uCustomer = insertUser.run('Ananya Sharma', 'ananya.sharma@demo.medicinefinder.org', '+91 98201 11223', customerHash, 'customer').lastInsertRowid;
  const uCustomer2 = insertUser.run('Rohan Kulkarni', 'rohan.kulkarni@demo.medicinefinder.org', '+91 98201 44556', customerHash, 'customer').lastInsertRowid;
  const uOwner1 = insertUser.run('Rajesh Patel', 'rajesh.patel@demo.medicinefinder.org', '+91 98230 55101', ownerHash, 'pharmacy_owner').lastInsertRowid;
  const uOwner2 = insertUser.run('Dr. Kavita Deshmukh', 'kavita.deshmukh@demo.medicinefinder.org', '+91 98230 55102', ownerHash, 'pharmacy_owner').lastInsertRowid;
  const uOwner3 = insertUser.run('Suresh Iyer', 'suresh.iyer@demo.medicinefinder.org', '+91 98230 55103', ownerHash, 'pharmacy_owner').lastInsertRowid;
  const uOwner4 = insertUser.run('Farhan Shaikh', 'farhan.shaikh@demo.medicinefinder.org', '+91 98230 55104', ownerHash, 'pharmacy_owner').lastInsertRowid;
  const uOwner5 = insertUser.run('Priya Joshi', 'priya.joshi@demo.medicinefinder.org', '+91 98230 55105', ownerHash, 'pharmacy_owner').lastInsertRowid;
  const uOwnerPending = insertUser.run('Meera Nair', 'meera.nair@demo.medicinefinder.org', '+91 98230 55106', ownerHash, 'pharmacy_owner').lastInsertRowid;
  const uAdmin = insertUser.run('System Administrator', 'admin@demo.medicinefinder.org', '+91 90000 10000', adminHash, 'admin').lastInsertRowid;

  // Demonstration pharmacies with realistic regional coordinates (Pune city neighborhoods - clearly marked as demo data)
  const insertPharmacy = db.prepare(`
    INSERT INTO pharmacies (name, license_number, address, city, state, pin_code, phone, email, latitude, longitude, opening_hours, approval_status, is_demo_data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const p1 = insertPharmacy.run(
    'Shivaji Nagar Community Pharmacy (Demo)',
    'MH-PZ-2024-88101',
    '14 Fergusson College Road, Shivajinagar',
    'Pune',
    'Maharashtra',
    '411004',
    '+91 20 2553 1101',
    'shivajinagar@demo-pharmacy.org',
    18.5284,
    73.8419,
    '08:00 AM - 11:00 PM',
    'approved'
  ).lastInsertRowid;

  const p2 = insertPharmacy.run(
    'Deccan Care Medical Store (Demo)',
    'MH-PZ-2024-88102',
    '82 Jangli Maharaj Road, Deccan Gymkhana',
    'Pune',
    'Maharashtra',
    '411004',
    '+91 20 2553 2202',
    'deccancare@demo-pharmacy.org',
    18.5196,
    73.8453,
    '24 Hours Open',
    'approved'
  ).lastInsertRowid;

  const p3 = insertPharmacy.run(
    'Kothrud Wellness Chemist (Demo)',
    'MH-PZ-2024-88103',
    '210 Paud Road, Near Karve Statue, Kothrud',
    'Pune',
    'Maharashtra',
    '411038',
    '+91 20 2544 3303',
    'kothrud@demo-pharmacy.org',
    18.5074,
    73.8077,
    '07:30 AM - 10:30 PM',
    'approved'
  ).lastInsertRowid;

  const p4 = insertPharmacy.run(
    'Koregaon HealthPlus Apothecary (Demo)',
    'MH-PZ-2024-88104',
    'Lane 6, North Main Road, Koregaon Park',
    'Pune',
    'Maharashtra',
    '411001',
    '+91 20 2615 4404',
    'koregaon@demo-pharmacy.org',
    18.5362,
    73.8939,
    '08:30 AM - 10:00 PM',
    'approved'
  ).lastInsertRowid;

  const p5 = insertPharmacy.run(
    'Baner MedPoint Pharmacy (Demo)',
    'MH-PZ-2024-88105',
    '45 Baner High Street, Near Balewadi Phata',
    'Pune',
    'Maharashtra',
    '411045',
    '+91 20 2729 5505',
    'baner@demo-pharmacy.org',
    18.5590,
    73.7868,
    '08:00 AM - 11:00 PM',
    'approved'
  ).lastInsertRowid;

  const p6Pending = insertPharmacy.run(
    'Aundh Lifeline Chemists (Demo)',
    'MH-PZ-2025-88106',
    '19 ITI Road, Parihar Chowk, Aundh',
    'Pune',
    'Maharashtra',
    '411007',
    '+91 20 2588 6606',
    'aundh@demo-pharmacy.org',
    18.5580,
    73.8075,
    '08:00 AM - 10:00 PM',
    'pending'
  ).lastInsertRowid;

  const insertOwner = db.prepare(`
    INSERT INTO pharmacy_owners (user_id, pharmacy_id, owner_name, designation)
    VALUES (?, ?, ?, ?)
  `);
  insertOwner.run(uOwner1, p1, 'Rajesh Patel', 'Proprietor & Chief Pharmacist');
  insertOwner.run(uOwner2, p2, 'Dr. Kavita Deshmukh', 'Clinical Pharmacist');
  insertOwner.run(uOwner3, p3, 'Suresh Iyer', 'Managing Partner');
  insertOwner.run(uOwner4, p4, 'Farhan Shaikh', 'Licensed Pharmacist');
  insertOwner.run(uOwner5, p5, 'Priya Joshi', 'Store Director');
  insertOwner.run(uOwnerPending, p6Pending, 'Meera Nair', 'Registered Pharmacist');

  const insertApproval = db.prepare(`
    INSERT INTO pharmacy_approval_requests (pharmacy_id, submitted_by_user_id, reviewed_by_user_id, status, review_notes, reviewed_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertApproval.run(p1, uOwner1, uAdmin, 'approved', 'License verified against state pharmacy registry.', '2026-11-10 09:30:00');
  insertApproval.run(p2, uOwner2, uAdmin, 'approved', '24-hour pharmacy license verified.', '2026-11-12 11:15:00');
  insertApproval.run(p3, uOwner3, uAdmin, 'approved', 'Approved after document inspection.', '2026-11-14 14:20:00');
  insertApproval.run(p4, uOwner4, uAdmin, 'approved', 'Approved and coordinates confirmed.', '2026-11-16 10:00:00');
  insertApproval.run(p5, uOwner5, uAdmin, 'approved', 'Approved.', '2026-11-18 16:45:00');
  insertApproval.run(p6Pending, uOwnerPending, null, 'pending', 'Awaiting license verification review.', null);

  // Master Medicines Catalog (16 distinct, realistic medicines)
  const insertMed = db.prepare(`
    INSERT INTO medicines (name, brand_name, generic_name, salt_composition, manufacturer, dosage_form, strength, packaging, category, prescription_required, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const meds: Array<number | bigint> = [];
  const medSeed = [
    ['Dolo 650 Tablet', 'Dolo', 'Paracetamol', 'Paracetamol IP 650 mg', 'Micro Labs Ltd', 'Tablet', '650 mg', 'Strip of 15 tablets', 'Analgesics & Antipyretics', 0, 'Commonly used analgesic and antipyretic reference medicine for fever and mild-to-moderate pain relief.'],
    ['Calpol 500 Tablet', 'Calpol', 'Paracetamol', 'Paracetamol IP 500 mg', 'GlaxoSmithKline Pharmaceuticals', 'Tablet', '500 mg', 'Strip of 15 tablets', 'Analgesics & Antipyretics', 0, 'Standard-strength paracetamol tablet used for fever reduction and general headache or body ache relief.'],
    ['Augmentin 625 Duo', 'Augmentin', 'Amoxicillin + Clavulanic Acid', 'Amoxicillin 500 mg + Clavulanic Acid 125 mg', 'GlaxoSmithKline Pharmaceuticals', 'Tablet', '625 mg', 'Strip of 10 tablets', 'Antibiotics', 1, 'Broad-spectrum beta-lactam antibiotic combination prescribed for bacterial infections under medical supervision.'],
    ['Azithral 500 Tablet', 'Azithral', 'Azithromycin', 'Azithromycin IP 500 mg', 'Alembic Pharmaceuticals Ltd', 'Tablet', '500 mg', 'Strip of 5 tablets', 'Antibiotics', 1, 'Macrolide antibiotic prescribed for respiratory tract, skin, and ENT bacterial infections.'],
    ['Pan-D Capsule PR', 'Pan-D', 'Pantoprazole + Domperidone', 'Pantoprazole 40 mg + Domperidone 30 mg SR', 'Alkem Laboratories Ltd', 'Capsule', '40 mg / 30 mg', 'Strip of 15 capsules', 'Gastrointestinal', 1, 'Proton-pump inhibitor and prokinetic combination used in acid reflux and dyspepsia management.'],
    ['Omez 20 Capsule', 'Omez', 'Omeprazole', 'Omeprazole IP 20 mg', 'Dr. Reddy\'s Laboratories', 'Capsule', '20 mg', 'Strip of 20 capsules', 'Gastrointestinal', 0, 'Gastric acid reducer used for heartburn, acidity, and gastroesophageal reflux symptoms.'],
    ['Glycomet-GP 1 Tablet', 'Glycomet-GP', 'Glimepiride + Metformin', 'Glimepiride 1 mg + Metformin 500 mg SR', 'USV Pvt Ltd', 'Tablet', '1 mg / 500 mg', 'Strip of 15 tablets', 'Diabetes Care', 1, 'Dual oral anti-diabetic formulation prescribed for type 2 glycemic control alongside diet and exercise.'],
    ['Janumet 50/500 Tablet', 'Janumet', 'Sitagliptin + Metformin', 'Sitagliptin 50 mg + Metformin HCl 500 mg', 'MSD Pharmaceuticals', 'Tablet', '50 mg / 500 mg', 'Strip of 14 tablets', 'Diabetes Care', 1, 'DPP-4 inhibitor and biguanide combination prescribed for adult type 2 diabetes management.'],
    ['Telma 40 Tablet', 'Telma', 'Telmisartan', 'Telmisartan IP 40 mg', 'Glenmark Pharmaceuticals', 'Tablet', '40 mg', 'Strip of 15 tablets', 'Cardiovascular', 1, 'Angiotensin II receptor blocker (ARB) prescribed for hypertension and cardiovascular risk reduction.'],
    ['Ecosprin 75 Tablet', 'Ecosprin', 'Aspirin', 'Acetylsalicylic Acid IP 75 mg', 'USV Pvt Ltd', 'Tablet', '75 mg', 'Strip of 14 tablets', 'Cardiovascular', 0, 'Low-dose gastro-resistant antiplatelet tablet used under physician guidance for cardiovascular prevention.'],
    ['Atorva 10 Tablet', 'Atorva', 'Atorvastatin', 'Atorvastatin IP 10 mg', 'Zydus Lifesciences', 'Tablet', '10 mg', 'Strip of 15 tablets', 'Cardiovascular', 1, 'Statin lipid-lowering agent prescribed to help manage elevated LDL cholesterol and triglycerides.'],
    ['Montair LC Tablet', 'Montair LC', 'Montelukast + Levocetirizine', 'Montelukast 10 mg + Levocetirizine 5 mg', 'Cipla Ltd', 'Tablet', '10 mg / 5 mg', 'Strip of 15 tablets', 'Respiratory & Allergy', 1, 'Anti-allergic combination prescribed for seasonal allergic rhinitis and airway symptom control.'],
    ['Allegra 120 Tablet', 'Allegra', 'Fexofenadine', 'Fexofenadine HCl IP 120 mg', 'Sanofi India Ltd', 'Tablet', '120 mg', 'Strip of 10 tablets', 'Respiratory & Allergy', 0, 'Non-drowsy second-generation antihistamine used for sneezing, runny nose, and allergic hives.'],
    ['Asthalin Inhaler 100 mcg', 'Asthalin', 'Salbutamol', 'Salbutamol Sulphate 100 mcg/puff', 'Cipla Ltd', 'Inhaler', '100 mcg', '1 Metered Dose Inhaler (200 doses)', 'Respiratory & Allergy', 1, 'Short-acting bronchodilator rescue inhaler prescribed for acute bronchospasm and asthma relief.'],
    ['Shelcal 500 Tablet', 'Shelcal', 'Calcium + Vitamin D3', 'Elemental Calcium 500 mg + Vitamin D3 250 IU', 'Torrent Pharmaceuticals', 'Tablet', '500 mg', 'Strip of 15 tablets', 'Vitamins & Supplements', 0, 'Mineral and vitamin D3 supplement supporting bone density and daily calcium intake.'],
    ['Becosules Capsule', 'Becosules', 'Vitamin B-Complex + Vitamin C', 'B-Complex + Vitamin C 150 mg', 'Pfizer Ltd', 'Capsule', 'Standard', 'Strip of 20 capsules', 'Vitamins & Supplements', 0, 'Multivitamin formulation supporting cellular energy metabolism and nutritional recovery.']
  ];

  for (const m of medSeed) {
    meds.push(insertMed.run(...m).lastInsertRowid);
  }

  // Inventory Records (Clearly marked demonstration data with varied prices, stocks, and timestamps)
  const insertInv = db.prepare(`
    INSERT INTO pharmacy_inventory (pharmacy_id, medicine_id, price, quantity, availability_status, is_demo_data, last_updated_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);

  const inventoryRows: Array<[number | bigint, number | bigint, number, number, string, string]> = [
    // Dolo 650 (meds[0]) across 5 pharmacies
    [p1, meds[0], 32.50, 84, 'in_stock', '2026-11-29 03:45:00'],
    [p2, meds[0], 30.80, 120, 'in_stock', '2026-11-29 04:10:00'],
    [p3, meds[0], 34.00, 9, 'low_stock', '2026-11-28 21:30:00'],
    [p4, meds[0], 33.75, 45, 'in_stock', '2026-11-29 01:15:00'],
    [p5, meds[0], 31.90, 0, 'out_of_stock', '2026-11-28 19:00:00'],

    // Calpol 500 (meds[1])
    [p1, meds[1], 18.20, 62, 'in_stock', '2026-11-29 03:10:00'],
    [p2, meds[1], 17.50, 95, 'in_stock', '2026-11-29 04:05:00'],
    [p4, meds[1], 19.00, 12, 'low_stock', '2026-11-28 18:40:00'],

    // Augmentin 625 (meds[2])
    [p1, meds[2], 198.00, 32, 'in_stock', '2026-11-29 02:20:00'],
    [p2, meds[2], 189.50, 48, 'in_stock', '2026-11-29 04:12:00'],
    [p3, meds[2], 204.00, 6, 'low_stock', '2026-11-28 20:15:00'],
    [p5, meds[2], 195.00, 24, 'in_stock', '2026-11-29 00:50:00'],

    // Azithral 500 (meds[3])
    [p1, meds[3], 119.00, 40, 'in_stock', '2026-11-29 03:00:00'],
    [p3, meds[3], 114.50, 28, 'in_stock', '2026-11-28 22:10:00'],
    [p4, meds[3], 122.00, 0, 'out_of_stock', '2026-11-28 17:30:00'],

    // Pan-D (meds[4])
    [p1, meds[4], 185.00, 50, 'in_stock', '2026-11-29 03:30:00'],
    [p2, meds[4], 179.00, 74, 'in_stock', '2026-11-29 04:00:00'],
    [p3, meds[4], 188.50, 18, 'in_stock', '2026-11-28 21:00:00'],
    [p5, meds[4], 182.00, 7, 'low_stock', '2026-11-28 23:20:00'],

    // Omez 20 (meds[5])
    [p2, meds[5], 54.00, 65, 'in_stock', '2026-11-29 03:50:00'],
    [p4, meds[5], 56.50, 30, 'in_stock', '2026-11-29 01:05:00'],
    [p5, meds[5], 52.00, 42, 'in_stock', '2026-11-28 22:45:00'],

    // Glycomet-GP 1 (meds[6])
    [p1, meds[6], 142.00, 38, 'in_stock', '2026-11-29 02:45:00'],
    [p2, meds[6], 136.00, 55, 'in_stock', '2026-11-29 04:02:00'],
    [p3, meds[6], 145.00, 8, 'low_stock', '2026-11-28 19:30:00'],

    // Janumet 50/500 (meds[7])
    [p2, meds[7], 368.00, 22, 'in_stock', '2026-11-29 03:15:00'],
    [p4, meds[7], 375.00, 14, 'in_stock', '2026-11-28 20:40:00'],
    [p5, meds[7], 362.00, 5, 'low_stock', '2026-11-28 18:10:00'],

    // Telma 40 (meds[8])
    [p1, meds[8], 212.00, 60, 'in_stock', '2026-11-29 03:20:00'],
    [p2, meds[8], 204.50, 80, 'in_stock', '2026-11-29 04:08:00'],
    [p3, meds[8], 215.00, 35, 'in_stock', '2026-11-28 21:55:00'],
    [p4, meds[8], 210.00, 0, 'out_of_stock', '2026-11-28 16:00:00'],

    // Ecosprin 75 (meds[9])
    [p1, meds[9], 5.20, 140, 'in_stock', '2026-11-29 03:35:00'],
    [p2, meds[9], 4.85, 200, 'in_stock', '2026-11-29 04:15:00'],
    [p5, meds[9], 5.10, 90, 'in_stock', '2026-11-28 23:00:00'],

    // Atorva 10 (meds[10])
    [p1, meds[10], 89.00, 44, 'in_stock', '2026-11-29 02:10:00'],
    [p2, meds[10], 84.50, 70, 'in_stock', '2026-11-29 04:01:00'],
    [p3, meds[10], 91.00, 19, 'in_stock', '2026-11-28 20:30:00'],

    // Montair LC (meds[11])
    [p1, meds[11], 218.00, 36, 'in_stock', '2026-11-29 03:05:00'],
    [p2, meds[11], 209.00, 52, 'in_stock', '2026-11-29 04:11:00'],
    [p4, meds[11], 224.00, 11, 'low_stock', '2026-11-28 19:20:00'],
    [p5, meds[11], 214.00, 29, 'in_stock', '2026-11-28 23:45:00'],

    // Allegra 120 (meds[12])
    [p1, meds[12], 192.00, 25, 'in_stock', '2026-11-29 01:40:00'],
    [p3, meds[12], 188.00, 16, 'in_stock', '2026-11-28 22:00:00'],
    [p4, meds[12], 196.00, 0, 'unknown', '2026-11-26 14:00:00'],

    // Asthalin Inhaler (meds[13])
    [p1, meds[13], 158.00, 18, 'in_stock', '2026-11-29 03:40:00'],
    [p2, meds[13], 152.00, 27, 'in_stock', '2026-11-29 04:06:00'],
    [p3, meds[13], 160.00, 4, 'low_stock', '2026-11-28 18:50:00'],

    // Shelcal 500 (meds[14])
    [p1, meds[14], 132.00, 58, 'in_stock', '2026-11-29 03:25:00'],
    [p2, meds[14], 126.50, 90, 'in_stock', '2026-11-29 04:14:00'],
    [p5, meds[14], 130.00, 34, 'in_stock', '2026-11-28 23:10:00'],

    // Becosules (meds[15])
    [p1, meds[15], 49.00, 75, 'in_stock', '2026-11-29 03:55:00'],
    [p2, meds[15], 46.50, 110, 'in_stock', '2026-11-29 04:09:00'],
    [p3, meds[15], 50.00, 42, 'in_stock', '2026-11-28 21:40:00'],
    [p4, meds[15], 48.00, 26, 'in_stock', '2026-11-29 00:30:00']
  ];

  for (const row of inventoryRows) {
    insertInv.run(...row);
  }

  // Sample customer search history & favourites
  const insertSearch = db.prepare(`INSERT INTO user_search_history (user_id, query, results_count) VALUES (?, ?, ?)`);
  insertSearch.run(uCustomer, 'Dolo 650', 1);
  insertSearch.run(uCustomer, 'Paracetamol', 2);
  insertSearch.run(uCustomer, 'Montair LC', 1);

  const insertFav = db.prepare(`INSERT INTO favourite_medicines (user_id, medicine_id) VALUES (?, ?)`);
  insertFav.run(uCustomer, meds[0]);
  insertFav.run(uCustomer, meds[8]);
  insertFav.run(uCustomer, meds[14]);

  const insertViewed = db.prepare(`INSERT INTO recently_viewed_medicines (user_id, medicine_id) VALUES (?, ?)`);
  insertViewed.run(uCustomer, meds[0]);
  insertViewed.run(uCustomer, meds[4]);
  insertViewed.run(uCustomer, meds[11]);

  // Sample inventory update history for Owner 1
  const insertInvHist = db.prepare(`
    INSERT INTO inventory_update_history (inventory_id, pharmacy_id, medicine_id, updated_by_user_id, action_type, previous_price, new_price, previous_quantity, new_quantity, previous_status, new_status, note)
    VALUES (?, ?, ?, ?, 'update', ?, ?, ?, ?, ?, ?, ?)
  `);
  insertInvHist.run(1, p1, meds[0], uOwner1, 33.00, 32.50, 60, 84, 'in_stock', 'in_stock', 'Morning batch restock');
  insertInvHist.run(3, p1, meds[2], uOwner1, 202.00, 198.00, 18, 32, 'in_stock', 'in_stock', 'Updated supplier MRP discount');

  // Sample data inaccuracy report
  db.prepare(`
    INSERT INTO data_inaccuracy_reports (reporter_user_id, pharmacy_id, medicine_id, issue_type, description, status)
    VALUES (?, ?, ?, ?, ?, 'open')
  `).run(uCustomer2, p4, meds[12], 'Availability Unclear', 'Stock showed as unknown since last week; please verify counter availability.');

  // Sample notification
  db.prepare(`
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (?, ?, ?, ?)
  `).run(uOwnerPending, 'Application Under Review', 'Your pharmacy registration for Aundh Lifeline Chemists (Demo) is awaiting administrator approval.', 'info');

  db.prepare(`
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (?, ?, ?, ?)
  `).run(uOwner1, 'Pharmacy Approved', 'Shivaji Nagar Community Pharmacy (Demo) is active and visible to customers.', 'success');

  // Sample audit log
  db.prepare(`
    INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, details_json, ip_address)
    VALUES (?, 'APPROVE_PHARMACY', 'pharmacy', ?, ?, '127.0.0.1')
  `).run(uAdmin, p1, JSON.stringify({ pharmacy_name: 'Shivaji Nagar Community Pharmacy (Demo)' }));
}
