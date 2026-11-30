-- Medicine Finder Clearly Labelled Demonstration Seed Data (MySQL 8.0)
USE medicine_finder;

-- Note: Passwords should be hashed with bcrypt before production use.
-- Demo credentials documented in README.md

INSERT IGNORE INTO pharmacies (id, name, license_number, address, city, state, pin_code, phone, email, latitude, longitude, opening_hours, approval_status, is_demo_data) VALUES
(1, 'Shivaji Nagar Community Pharmacy (Demo)', 'MH-PZ-2024-88101', '14 Fergusson College Road, Shivajinagar', 'Pune', 'Maharashtra', '411004', '+91 20 2553 1101', 'shivajinagar@demo-pharmacy.org', 18.5284000, 73.8419000, '08:00 AM - 11:00 PM', 'approved', 1),
(2, 'Deccan Care Medical Store (Demo)', 'MH-PZ-2024-88102', '82 Jangli Maharaj Road, Deccan Gymkhana', 'Pune', 'Maharashtra', '411004', '+91 20 2553 2202', 'deccancare@demo-pharmacy.org', 18.5196000, 73.8453000, '24 Hours Open', 'approved', 1),
(3, 'Kothrud Wellness Chemist (Demo)', 'MH-PZ-2024-88103', '210 Paud Road, Near Karve Statue, Kothrud', 'Pune', 'Maharashtra', '411038', '+91 20 2544 3303', 'kothrud@demo-pharmacy.org', 18.5074000, 73.8077000, '07:30 AM - 10:30 PM', 'approved', 1),
(4, 'Koregaon HealthPlus Apothecary (Demo)', 'MH-PZ-2024-88104', 'Lane 6, North Main Road, Koregaon Park', 'Pune', 'Maharashtra', '411001', '+91 20 2615 4404', 'koregaon@demo-pharmacy.org', 18.5362000, 73.8939000, '08:30 AM - 10:00 PM', 'approved', 1),
(5, 'Baner MedPoint Pharmacy (Demo)', 'MH-PZ-2024-88105', '45 Baner High Street, Near Balewadi Phata', 'Pune', 'Maharashtra', '411045', '+91 20 2729 5505', 'baner@demo-pharmacy.org', 18.5590000, 73.7868000, '08:00 AM - 11:00 PM', 'approved', 1),
(6, 'Aundh Lifeline Chemists (Demo)', 'MH-PZ-2025-88106', '19 ITI Road, Parihar Chowk, Aundh', 'Pune', 'Maharashtra', '411007', '+91 20 2588 6606', 'aundh@demo-pharmacy.org', 18.5580000, 73.8075000, '08:00 AM - 10:00 PM', 'pending', 1);

INSERT IGNORE INTO medicines (id, name, brand_name, generic_name, salt_composition, manufacturer, dosage_form, strength, packaging, category, prescription_required, description) VALUES
(1, 'Dolo 650 Tablet', 'Dolo', 'Paracetamol', 'Paracetamol IP 650 mg', 'Micro Labs Ltd', 'Tablet', '650 mg', 'Strip of 15 tablets', 'Analgesics & Antipyretics', 0, 'Commonly used analgesic and antipyretic reference medicine for fever and mild-to-moderate pain relief.'),
(2, 'Calpol 500 Tablet', 'Calpol', 'Paracetamol', 'Paracetamol IP 500 mg', 'GlaxoSmithKline Pharmaceuticals', 'Tablet', '500 mg', 'Strip of 15 tablets', 'Analgesics & Antipyretics', 0, 'Standard-strength paracetamol tablet used for fever reduction and general headache or body ache relief.'),
(3, 'Augmentin 625 Duo', 'Augmentin', 'Amoxicillin + Clavulanic Acid', 'Amoxicillin 500 mg + Clavulanic Acid 125 mg', 'GlaxoSmithKline Pharmaceuticals', 'Tablet', '625 mg', 'Strip of 10 tablets', 'Antibiotics', 1, 'Broad-spectrum beta-lactam antibiotic combination prescribed for bacterial infections under medical supervision.'),
(4, 'Azithral 500 Tablet', 'Azithral', 'Azithromycin', 'Azithromycin IP 500 mg', 'Alembic Pharmaceuticals Ltd', 'Tablet', '500 mg', 'Strip of 5 tablets', 'Antibiotics', 1, 'Macrolide antibiotic prescribed for respiratory tract, skin, and ENT bacterial infections.'),
(5, 'Pan-D Capsule PR', 'Pan-D', 'Pantoprazole + Domperidone', 'Pantoprazole 40 mg + Domperidone 30 mg SR', 'Alkem Laboratories Ltd', 'Capsule', '40 mg / 30 mg', 'Strip of 15 capsules', 'Gastrointestinal', 1, 'Proton-pump inhibitor and prokinetic combination used in acid reflux and dyspepsia management.'),
(6, 'Telma 40 Tablet', 'Telma', 'Telmisartan', 'Telmisartan IP 40 mg', 'Glenmark Pharmaceuticals', 'Tablet', '40 mg', 'Strip of 15 tablets', 'Cardiovascular', 1, 'Angiotensin II receptor blocker prescribed for hypertension management.');

INSERT IGNORE INTO pharmacy_inventory (pharmacy_id, medicine_id, price, quantity, availability_status, is_demo_data) VALUES
(1, 1, 32.50, 84, 'in_stock', 1),
(2, 1, 30.80, 120, 'in_stock', 1),
(3, 1, 34.00, 9, 'low_stock', 1),
(5, 1, 31.90, 0, 'out_of_stock', 1),
(1, 3, 198.00, 32, 'in_stock', 1),
(2, 3, 189.50, 48, 'in_stock', 1),
(1, 5, 185.00, 50, 'in_stock', 1),
(2, 5, 179.00, 74, 'in_stock', 1);
