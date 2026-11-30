import express from 'express';
import type { Request, Response } from 'express';
import { db } from './db.ts';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  requireAuth,
  optionalAuth,
  requireRole,
  writeAuditLog,
  type AuthenticatedRequest,
  type AuthUser,
} from './auth.ts';
import {
  haversineDistanceKm,
  deriveAvailabilityStatus,
  isValidEmail,
  isValidPhone,
  isValidLatitude,
  isValidLongitude,
} from './utils.ts';
import { openApiSpec, renderSwaggerHtml } from './openapi.ts';

export function createApiRouter(): express.Router {
  const api = express.Router();

  // --- OpenAPI / Swagger Docs ---
  api.get('/openapi.json', (_req: Request, res: Response) => {
    res.json(openApiSpec);
  });

  api.get('/docs', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderSwaggerHtml());
  });

  // --- Public Platform Stats & Contact ---
  api.get('/stats/public', (_req: Request, res: Response) => {
    const medicinesCount = (db.prepare('SELECT COUNT(*) as c FROM medicines').get() as { c: number }).c;
    const approvedPharmacies = (
      db.prepare("SELECT COUNT(*) as c FROM pharmacies WHERE approval_status = 'approved'").get() as { c: number }
    ).c;
    const inventoryListings = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM pharmacy_inventory pi JOIN pharmacies p ON p.id = pi.pharmacy_id WHERE p.approval_status = 'approved'"
        )
        .get() as { c: number }
    ).c;
    const citiesCount = (
      db.prepare("SELECT COUNT(DISTINCT city) as c FROM pharmacies WHERE approval_status = 'approved'").get() as {
        c: number;
      }
    ).c;
    const categories = db
      .prepare('SELECT category, COUNT(*) as count FROM medicines GROUP BY category ORDER BY count DESC')
      .all();

    res.json({
      medicines_count: medicinesCount,
      approved_pharmacies: approvedPharmacies,
      inventory_listings: inventoryListings,
      cities_count: citiesCount,
      categories,
    });
  });

  api.post('/contact', (req: Request, res: Response) => {
    const { full_name, email, subject, message } = req.body || {};
    if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ detail: 'Please provide your full name.' });
      return;
    }
    if (!email || typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ detail: 'Please provide a valid email address.' });
      return;
    }
    if (!subject || typeof subject !== 'string' || subject.trim().length < 3) {
      res.status(400).json({ detail: 'Please enter a subject.' });
      return;
    }
    if (!message || typeof message !== 'string' || message.trim().length < 10) {
      res.status(400).json({ detail: 'Message must be at least 10 characters.' });
      return;
    }

    db.prepare('INSERT INTO contact_messages (full_name, email, subject, message) VALUES (?, ?, ?, ?)').run(
      full_name.trim(),
      email.trim().toLowerCase(),
      subject.trim(),
      message.trim()
    );

    res.status(201).json({ message: 'Your inquiry has been received. Our support coordinator will respond shortly.' });
  });

  // --- Authentication Module ---
  api.post('/auth/register', (req: Request, res: Response) => {
    const { full_name, email, phone, password, confirm_password, role } = req.body || {};

    if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ detail: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!email || typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ detail: 'A valid email address is required.' });
      return;
    }
    if (!phone || typeof phone !== 'string' || !isValidPhone(phone)) {
      res.status(400).json({ detail: 'A valid phone number (7-15 digits) is required.' });
      return;
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ detail: 'Password must be at least 8 characters long.' });
      return;
    }
    if (confirm_password !== undefined && password !== confirm_password) {
      res.status(400).json({ detail: 'Password and confirm password do not match.' });
      return;
    }

    // Only customer or pharmacy_owner can self-register (admin cannot be self-assigned)
    const assignedRole = role === 'pharmacy_owner' ? 'pharmacy_owner' : 'customer';
    const normalizedEmail = email.trim().toLowerCase();

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      res.status(409).json({ detail: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const result = db
      .prepare(
        'INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_demo) VALUES (?, ?, ?, ?, ?, 1, 0)'
      )
      .run(full_name.trim(), normalizedEmail, phone.trim(), passwordHash, assignedRole);

    const newUser = db
      .prepare('SELECT id, full_name, email, phone, role, is_active FROM users WHERE id = ?')
      .get(result.lastInsertRowid) as unknown as AuthUser;

    const accessToken = signAccessToken(newUser);

    writeAuditLog(
      newUser.id,
      'USER_REGISTERED',
      'user',
      newUser.id,
      { role: newUser.role, email: newUser.email },
      req.ip
    );

    res.status(201).json({
      access_token: accessToken,
      token_type: 'bearer',
      user: newUser,
    });
  });

  api.post('/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
      res.status(400).json({ detail: 'Email and password are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const row = db
      .prepare('SELECT id, full_name, email, phone, password_hash, role, is_active FROM users WHERE email = ?')
      .get(normalizedEmail) as (AuthUser & { password_hash: string }) | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ detail: 'Invalid email or password.' });
      return;
    }

    if (row.is_active !== 1) {
      res.status(403).json({ detail: 'Your account has been deactivated. Contact system administration.' });
      return;
    }

    const user: AuthUser = {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      is_active: row.is_active,
    };

    const accessToken = signAccessToken(user);
    res.json({
      access_token: accessToken,
      token_type: 'bearer',
      user,
    });
  });

  api.post('/auth/forgot-password', (req: Request, res: Response) => {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ detail: 'Please enter a valid email address.' });
      return;
    }
    db.prepare('INSERT INTO password_reset_requests (email) VALUES (?)').run(email.trim().toLowerCase());
    // Always return generic message to avoid account enumeration
    res.json({
      message:
        'If an account matches that email address, password reset instructions have been logged for verification.',
    });
  });

  api.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let pharmacy = null;
    if (user.role === 'pharmacy_owner') {
      pharmacy = db
        .prepare(
          `SELECT p.*, po.owner_name, po.designation
           FROM pharmacies p
           JOIN pharmacy_owners po ON po.pharmacy_id = p.id
           WHERE po.user_id = ?`
        )
        .get(user.id);
    }
    res.json({ user, pharmacy });
  });

  // --- User Profile, Search History, Favourites & Dashboard ---
  api.put('/users/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const { full_name, phone } = req.body || {};
    if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ detail: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!phone || typeof phone !== 'string' || !isValidPhone(phone)) {
      res.status(400).json({ detail: 'A valid phone number is required.' });
      return;
    }

    db.prepare("UPDATE users SET full_name = ?, phone = ?, updated_at = datetime('now') WHERE id = ?").run(
      full_name.trim(),
      phone.trim(),
      user.id
    );

    const updated = db
      .prepare('SELECT id, full_name, email, phone, role, is_active FROM users WHERE id = ?')
      .get(user.id);
    res.json({ user: updated, message: 'Profile updated successfully.' });
  });

  api.put('/users/password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const { current_password, new_password, confirm_password } = req.body || {};
    if (!current_password || !new_password || typeof new_password !== 'string' || new_password.length < 8) {
      res.status(400).json({ detail: 'Current password and a new password (min 8 characters) are required.' });
      return;
    }
    if (new_password !== confirm_password) {
      res.status(400).json({ detail: 'New password and confirmation do not match.' });
      return;
    }

    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
    if (!verifyPassword(current_password, row.password_hash)) {
      res.status(400).json({ detail: 'Current password is incorrect.' });
      return;
    }

    const newHash = hashPassword(new_password);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(newHash, user.id);
    res.json({ message: 'Password updated successfully.' });
  });

  api.get('/users/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  api.get('/users/search-history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const history = db
      .prepare('SELECT id, query, results_count, searched_at FROM user_search_history WHERE user_id = ? ORDER BY searched_at DESC LIMIT 20')
      .all(req.user!.id);
    res.json({ items: history });
  });

  api.delete('/users/search-history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    db.prepare('DELETE FROM user_search_history WHERE user_id = ?').run(req.user!.id);
    res.json({ message: 'Search history cleared.' });
  });

  api.get('/users/favourites', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const favs = db
      .prepare(
        `SELECT m.*, f.created_at as favourited_at,
                MIN(CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN pi.price END) as lowest_price,
                COUNT(CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN 1 END) as available_pharmacies
         FROM favourite_medicines f
         JOIN medicines m ON m.id = f.medicine_id
         LEFT JOIN pharmacy_inventory pi ON pi.medicine_id = m.id
         LEFT JOIN pharmacies p ON p.id = pi.pharmacy_id
         WHERE f.user_id = ?
         GROUP BY m.id
         ORDER BY f.created_at DESC`
      )
      .all(req.user!.id);
    res.json({ items: favs });
  });

  api.post('/users/favourites/:medicineId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const medicineId = Number(req.params.medicineId);
    const med = db.prepare('SELECT id FROM medicines WHERE id = ?').get(medicineId);
    if (!med) {
      res.status(404).json({ detail: 'Medicine not found.' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO favourite_medicines (user_id, medicine_id) VALUES (?, ?)').run(
      req.user!.id,
      medicineId
    );
    res.status(201).json({ message: 'Added to favourite medicines.', medicine_id: medicineId });
  });

  api.delete('/users/favourites/:medicineId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const medicineId = Number(req.params.medicineId);
    db.prepare('DELETE FROM favourite_medicines WHERE user_id = ? AND medicine_id = ?').run(req.user!.id, medicineId);
    res.json({ message: 'Removed from favourite medicines.', medicine_id: medicineId });
  });

  api.get('/users/dashboard', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.id;
    const searchHistory = db
      .prepare('SELECT id, query, results_count, searched_at FROM user_search_history WHERE user_id = ? ORDER BY searched_at DESC LIMIT 8')
      .all(userId);
    const favourites = db
      .prepare(
        `SELECT m.*, f.created_at as favourited_at,
                MIN(CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN pi.price END) as lowest_price
         FROM favourite_medicines f
         JOIN medicines m ON m.id = f.medicine_id
         LEFT JOIN pharmacy_inventory pi ON pi.medicine_id = m.id
         LEFT JOIN pharmacies p ON p.id = pi.pharmacy_id
         WHERE f.user_id = ?
         GROUP BY m.id
         ORDER BY f.created_at DESC LIMIT 8`
      )
      .all(userId);
    const recentlyViewed = db
      .prepare(
        `SELECT m.*, rv.viewed_at,
                MIN(CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN pi.price END) as lowest_price
         FROM recently_viewed_medicines rv
         JOIN medicines m ON m.id = rv.medicine_id
         LEFT JOIN pharmacy_inventory pi ON pi.medicine_id = m.id
         LEFT JOIN pharmacies p ON p.id = pi.pharmacy_id
         WHERE rv.user_id = ?
         GROUP BY m.id
         ORDER BY rv.viewed_at DESC LIMIT 6`
      )
      .all(userId);
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
      .all(userId);

    res.json({
      search_history: searchHistory,
      favourites,
      recently_viewed: recentlyViewed,
      notifications,
    });
  });

  // --- Medicine Search & Catalog ---
  api.get('/medicines/search', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const dosageForm = typeof req.query.dosage_form === 'string' ? req.query.dosage_form.trim() : '';
    const rxFilter = typeof req.query.rx === 'string' ? req.query.rx.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'relevance';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const offset = (page - 1) * limit;
    const recordHistory = req.query.track === '1';

    const conditions: string[] = ['1=1'];
    const params: Array<string | number> = [];

    if (q) {
      const like = `%${q.toLowerCase()}%`;
      conditions.push(
        '(LOWER(m.name) LIKE ? OR LOWER(m.brand_name) LIKE ? OR LOWER(m.generic_name) LIKE ? OR LOWER(m.salt_composition) LIKE ? OR LOWER(m.manufacturer) LIKE ?)'
      );
      params.push(like, like, like, like, like);
    }

    if (category && category !== 'all') {
      conditions.push('m.category = ?');
      params.push(category);
    }

    if (dosageForm && dosageForm !== 'all') {
      conditions.push('m.dosage_form = ?');
      params.push(dosageForm);
    }

    if (rxFilter === 'rx') {
      conditions.push('m.prescription_required = 1');
    } else if (rxFilter === 'otc') {
      conditions.push('m.prescription_required = 0');
    }

    const whereClause = conditions.join(' AND ');

    let orderBy = 'm.name ASC';
    if (sort === 'price_asc') {
      orderBy = 'CASE WHEN lowest_price IS NULL THEN 1 ELSE 0 END, lowest_price ASC, m.name ASC';
    } else if (sort === 'availability') {
      orderBy = 'available_pharmacies DESC, m.name ASC';
    }

    const totalRow = db
      .prepare(`SELECT COUNT(*) as count FROM medicines m WHERE ${whereClause}`)
      .get(...params) as { count: number };

    const items = db
      .prepare(
        `SELECT m.*,
                MIN(CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN pi.price END) as lowest_price,
                MAX(CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN pi.price END) as highest_price,
                COUNT(DISTINCT CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN p.id END) as available_pharmacies
         FROM medicines m
         LEFT JOIN pharmacy_inventory pi ON pi.medicine_id = m.id
         LEFT JOIN pharmacies p ON p.id = pi.pharmacy_id
         WHERE ${whereClause}
         GROUP BY m.id
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    if (recordHistory && req.user && q.length >= 2) {
      db.prepare('INSERT INTO user_search_history (user_id, query, results_count) VALUES (?, ?, ?)').run(
        req.user.id,
        q,
        totalRow.count
      );
    }

    res.json({
      items,
      total: totalRow.count,
      page,
      limit,
      total_pages: Math.max(1, Math.ceil(totalRow.count / limit)),
    });
  });

  api.get('/medicines', (req: Request, res: Response) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const totalRow = db.prepare('SELECT COUNT(*) as count FROM medicines').get() as { count: number };

    const items = db
      .prepare(
        `SELECT m.*,
                MIN(CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN pi.price END) as lowest_price,
                COUNT(DISTINCT CASE WHEN p.approval_status = 'approved' AND pi.availability_status IN ('in_stock', 'low_stock') THEN p.id END) as available_pharmacies
         FROM medicines m
         LEFT JOIN pharmacy_inventory pi ON pi.medicine_id = m.id
         LEFT JOIN pharmacies p ON p.id = pi.pharmacy_id
         GROUP BY m.id
         ORDER BY m.name ASC
         LIMIT ? OFFSET ?`
      )
      .all(limit, offset);

    res.json({
      items,
      total: totalRow.count,
      page,
      limit,
      total_pages: Math.max(1, Math.ceil(totalRow.count / limit)),
    });
  });

  api.get('/medicines/:id', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ detail: 'Invalid medicine ID.' });
      return;
    }

    const medicine = db.prepare('SELECT * FROM medicines WHERE id = ?').get(id);
    if (!medicine) {
      res.status(404).json({ detail: 'Medicine not found.' });
      return;
    }

    let isFavourite = false;
    if (req.user) {
      const fav = db
        .prepare('SELECT id FROM favourite_medicines WHERE user_id = ? AND medicine_id = ?')
        .get(req.user.id, id);
      isFavourite = Boolean(fav);

      db.prepare(
        `INSERT INTO recently_viewed_medicines (user_id, medicine_id, viewed_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(user_id, medicine_id) DO UPDATE SET viewed_at = datetime('now')`
      ).run(req.user.id, id);
    }

    res.json({
      medicine,
      is_favourite: isFavourite,
      disclaimer:
        'Medicine information is provided for reference only and does not substitute professional medical consultation, diagnosis, or prescription.',
    });
  });

  api.get('/medicines/:id/availability', (req: Request, res: Response) => {
    const medicineId = Number(req.params.id);
    if (!Number.isInteger(medicineId)) {
      res.status(400).json({ detail: 'Invalid medicine ID.' });
      return;
    }

    const medicine = db.prepare('SELECT * FROM medicines WHERE id = ?').get(medicineId);
    if (!medicine) {
      res.status(404).json({ detail: 'Medicine not found.' });
      return;
    }

    const userLat = req.query.lat !== undefined ? Number(req.query.lat) : null;
    const userLng = req.query.lng !== undefined ? Number(req.query.lng) : null;
    const hasLocation =
      userLat !== null && userLng !== null && isValidLatitude(userLat) && isValidLongitude(userLng);

    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
    const sortBy = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'price';

    const rows = db
      .prepare(
        `SELECT pi.id as inventory_id, pi.price, pi.quantity, pi.availability_status, pi.is_demo_data, pi.last_updated_at,
                p.id as pharmacy_id, p.name as pharmacy_name, p.address, p.city, p.state, p.pin_code,
                p.phone, p.latitude, p.longitude, p.opening_hours, p.is_demo_data as pharmacy_is_demo
         FROM pharmacy_inventory pi
         JOIN pharmacies p ON p.id = pi.pharmacy_id
         WHERE pi.medicine_id = ? AND p.approval_status = 'approved'`
      )
      .all(medicineId) as Array<{
      inventory_id: number;
      price: number;
      quantity: number;
      availability_status: string;
      is_demo_data: number;
      last_updated_at: string;
      pharmacy_id: number;
      pharmacy_name: string;
      address: string;
      city: string;
      state: string;
      pin_code: string;
      phone: string;
      latitude: number;
      longitude: number;
      opening_hours: string;
      pharmacy_is_demo: number;
    }>;

    // Lowest price among available (in_stock or low_stock)
    const availablePrices = rows
      .filter((r) => r.availability_status === 'in_stock' || r.availability_status === 'low_stock')
      .map((r) => r.price);
    const lowestPrice = availablePrices.length > 0 ? Math.min(...availablePrices) : null;

    let enriched = rows.map((row) => ({
      ...row,
      distance_km: hasLocation ? haversineDistanceKm(userLat!, userLng!, row.latitude, row.longitude) : null,
      is_lowest_price:
        lowestPrice !== null &&
        row.price === lowestPrice &&
        (row.availability_status === 'in_stock' || row.availability_status === 'low_stock'),
    }));

    if (statusFilter && statusFilter !== 'all') {
      enriched = enriched.filter((r) => r.availability_status === statusFilter);
    }

    if (sortBy === 'distance' && hasLocation) {
      enriched.sort((a, b) => (a.distance_km ?? 99999) - (b.distance_km ?? 99999));
    } else {
      enriched.sort((a, b) => a.price - b.price);
    }

    res.json({
      medicine,
      lowest_price: lowestPrice,
      listings: enriched,
    });
  });

  // --- Pharmacies Discovery & Registration ---
  api.get('/pharmacies', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const city = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
    const pin = typeof req.query.pin_code === 'string' ? req.query.pin_code.trim() : '';
    const userLat = req.query.lat !== undefined ? Number(req.query.lat) : null;
    const userLng = req.query.lng !== undefined ? Number(req.query.lng) : null;
    const hasLocation =
      userLat !== null && userLng !== null && isValidLatitude(userLat) && isValidLongitude(userLng);

    const conditions = ["p.approval_status = 'approved'"];
    const params: Array<string> = [];

    if (q) {
      const like = `%${q}%`;
      conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.address) LIKE ? OR LOWER(p.city) LIKE ? OR p.pin_code LIKE ?)');
      params.push(like, like, like, like);
    }
    if (city) {
      conditions.push('LOWER(p.city) LIKE ?');
      params.push(`%${city}%`);
    }
    if (pin) {
      conditions.push('p.pin_code LIKE ?');
      params.push(`%${pin}%`);
    }

    const rows = db
      .prepare(
        `SELECT p.*,
                COUNT(DISTINCT CASE WHEN pi.availability_status IN ('in_stock', 'low_stock') THEN pi.medicine_id END) as stocked_medicines_count
         FROM pharmacies p
         LEFT JOIN pharmacy_inventory pi ON pi.pharmacy_id = p.id
         WHERE ${conditions.join(' AND ')}
         GROUP BY p.id
         ORDER BY p.name ASC`
      )
      .all(...params) as Array<Record<string, unknown> & { latitude: number; longitude: number }>;

    const items = rows.map((row) => ({
      ...row,
      distance_km: hasLocation ? haversineDistanceKm(userLat!, userLng!, row.latitude, row.longitude) : null,
    }));

    if (hasLocation) {
      items.sort((a, b) => (a.distance_km ?? 99999) - (b.distance_km ?? 99999));
    }

    res.json({ items });
  });

  api.get('/pharmacies/nearby', (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = Number(req.query.radius_km) || 25;

    if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
      res.status(400).json({ detail: 'Valid latitude and longitude parameters are required.' });
      return;
    }

    const rows = db
      .prepare(
        `SELECT p.*,
                COUNT(DISTINCT CASE WHEN pi.availability_status IN ('in_stock', 'low_stock') THEN pi.medicine_id END) as stocked_medicines_count
         FROM pharmacies p
         LEFT JOIN pharmacy_inventory pi ON pi.pharmacy_id = p.id
         WHERE p.approval_status = 'approved'
         GROUP BY p.id`
      )
      .all() as Array<Record<string, unknown> & { latitude: number; longitude: number }>;

    const items = rows
      .map((row) => ({
        ...row,
        distance_km: haversineDistanceKm(lat, lng, row.latitude, row.longitude),
      }))
      .filter((row) => row.distance_km <= radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km);

    res.json({ items, center: { lat, lng }, radius_km: radiusKm });
  });

  api.get('/pharmacies/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ detail: 'Invalid pharmacy ID.' });
      return;
    }

    const pharmacy = db
      .prepare("SELECT * FROM pharmacies WHERE id = ? AND approval_status = 'approved'")
      .get(id);
    if (!pharmacy) {
      res.status(404).json({ detail: 'Approved pharmacy not found.' });
      return;
    }

    const inventory = db
      .prepare(
        `SELECT pi.id as inventory_id, pi.price, pi.quantity, pi.availability_status, pi.is_demo_data, pi.last_updated_at,
                m.id as medicine_id, m.name as medicine_name, m.brand_name, m.generic_name, m.strength, m.dosage_form, m.prescription_required, m.category
         FROM pharmacy_inventory pi
         JOIN medicines m ON m.id = pi.medicine_id
         WHERE pi.pharmacy_id = ?
         ORDER BY m.name ASC`
      )
      .all(id);

    res.json({ pharmacy, inventory });
  });

  api.post('/pharmacies/register', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const {
      pharmacy_name,
      owner_name,
      license_number,
      address,
      city,
      state,
      pin_code,
      phone,
      email,
      latitude,
      longitude,
      opening_hours,
    } = req.body || {};

    if (!pharmacy_name || !owner_name || !license_number || !address || !city || !state || !pin_code || !phone || !email) {
      res.status(400).json({ detail: 'All pharmacy details are required.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ detail: 'Valid pharmacy contact email is required.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ detail: 'Valid pharmacy phone number is required.' });
      return;
    }
    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    if (!isValidLatitude(latNum) || !isValidLongitude(lngNum)) {
      res.status(400).json({ detail: 'Valid latitude (-90 to 90) and longitude (-180 to 180) are required.' });
      return;
    }

    const existingOwnership = db.prepare('SELECT id FROM pharmacy_owners WHERE user_id = ?').get(user.id);
    if (existingOwnership) {
      res.status(409).json({ detail: 'Your account is already linked to a registered pharmacy.' });
      return;
    }

    const pharmRes = db
      .prepare(
        `INSERT INTO pharmacies (name, license_number, address, city, state, pin_code, phone, email, latitude, longitude, opening_hours, approval_status, is_demo_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0)`
      )
      .run(
        String(pharmacy_name).trim(),
        String(license_number).trim(),
        String(address).trim(),
        String(city).trim(),
        String(state).trim(),
        String(pin_code).trim(),
        String(phone).trim(),
        String(email).trim().toLowerCase(),
        latNum,
        lngNum,
        String(opening_hours || '08:00 AM - 10:00 PM').trim()
      );

    const pharmacyId = Number(pharmRes.lastInsertRowid);

    db.prepare('INSERT INTO pharmacy_owners (user_id, pharmacy_id, owner_name) VALUES (?, ?, ?)').run(
      user.id,
      pharmacyId,
      String(owner_name).trim()
    );

    db.prepare(
      'INSERT INTO pharmacy_approval_requests (pharmacy_id, submitted_by_user_id, status) VALUES (?, ?, ?)'
    ).run(pharmacyId, user.id, 'pending');

    if (user.role === 'customer') {
      db.prepare("UPDATE users SET role = 'pharmacy_owner', updated_at = datetime('now') WHERE id = ?").run(user.id);
    }

    db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)').run(
      user.id,
      'Pharmacy Registration Submitted',
      `${String(pharmacy_name).trim()} has been submitted for administrator review.`,
      'info'
    );

    writeAuditLog(
      user.id,
      'PHARMACY_REGISTRATION_SUBMITTED',
      'pharmacy',
      pharmacyId,
      { pharmacy_name },
      req.ip
    );

    const createdPharmacy = db.prepare('SELECT * FROM pharmacies WHERE id = ?').get(pharmacyId);
    const updatedUser = db
      .prepare('SELECT id, full_name, email, phone, role, is_active FROM users WHERE id = ?')
      .get(user.id) as unknown as AuthUser;
    const freshToken = signAccessToken(updatedUser);

    res.status(201).json({
      message: 'Pharmacy registered successfully and submitted for administrator approval.',
      pharmacy: createdPharmacy,
      user: updatedUser,
      access_token: freshToken,
    });
  });

  // --- Pharmacy Owner Portal & Inventory Management ---
  function getOwnedPharmacy(userId: number) {
    return db
      .prepare(
        `SELECT p.*, po.owner_name, po.designation
         FROM pharmacies p
         JOIN pharmacy_owners po ON po.pharmacy_id = p.id
         WHERE po.user_id = ?`
      )
      .get(userId) as (Record<string, unknown> & { id: number; approval_status: string }) | undefined;
  }

  api.get('/owner/pharmacy', requireAuth, requireRole(['pharmacy_owner']), (req: AuthenticatedRequest, res: Response) => {
    const pharmacy = getOwnedPharmacy(req.user!.id);
    if (!pharmacy) {
      res.status(404).json({ detail: 'No pharmacy profile registered for this owner yet.' });
      return;
    }
    const approval = db
      .prepare('SELECT * FROM pharmacy_approval_requests WHERE pharmacy_id = ? ORDER BY submitted_at DESC LIMIT 1')
      .get(pharmacy.id);
    res.json({ pharmacy, approval });
  });

  api.put('/owner/pharmacy', requireAuth, requireRole(['pharmacy_owner']), (req: AuthenticatedRequest, res: Response) => {
    const pharmacy = getOwnedPharmacy(req.user!.id);
    if (!pharmacy) {
      res.status(404).json({ detail: 'No pharmacy linked to this account.' });
      return;
    }
    const { name, address, city, state, pin_code, phone, email, latitude, longitude, opening_hours } = req.body || {};
    const latNum = Number(latitude ?? pharmacy.latitude);
    const lngNum = Number(longitude ?? pharmacy.longitude);
    if (!isValidLatitude(latNum) || !isValidLongitude(lngNum)) {
      res.status(400).json({ detail: 'Invalid latitude or longitude values.' });
      return;
    }

    db.prepare(
      `UPDATE pharmacies
       SET name = ?, address = ?, city = ?, state = ?, pin_code = ?, phone = ?, email = ?, latitude = ?, longitude = ?, opening_hours = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      String(name || pharmacy.name).trim(),
      String(address || pharmacy.address).trim(),
      String(city || pharmacy.city).trim(),
      String(state || pharmacy.state).trim(),
      String(pin_code || pharmacy.pin_code).trim(),
      String(phone || pharmacy.phone).trim(),
      String(email || pharmacy.email).trim().toLowerCase(),
      latNum,
      lngNum,
      String(opening_hours || pharmacy.opening_hours).trim(),
      pharmacy.id
    );

    res.json({ pharmacy: getOwnedPharmacy(req.user!.id), message: 'Pharmacy information updated.' });
  });

  api.get('/inventory', requireAuth, requireRole(['pharmacy_owner']), (req: AuthenticatedRequest, res: Response) => {
    const pharmacy = getOwnedPharmacy(req.user!.id);
    if (!pharmacy) {
      res.json({ items: [], stats: { total_medicines: 0, total_units: 0, low_stock: 0, out_of_stock: 0, recent_updates: 0 }, pharmacy: null });
      return;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';

    const conditions = ['pi.pharmacy_id = ?'];
    const params: Array<string | number> = [pharmacy.id];

    if (q) {
      const like = `%${q}%`;
      conditions.push('(LOWER(m.name) LIKE ? OR LOWER(m.brand_name) LIKE ? OR LOWER(m.generic_name) LIKE ?)');
      params.push(like, like, like);
    }
    if (statusFilter && statusFilter !== 'all') {
      conditions.push('pi.availability_status = ?');
      params.push(statusFilter);
    }

    const items = db
      .prepare(
        `SELECT pi.*, m.name as medicine_name, m.brand_name, m.generic_name, m.strength, m.dosage_form, m.category, m.manufacturer
         FROM pharmacy_inventory pi
         JOIN medicines m ON m.id = pi.medicine_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY pi.last_updated_at DESC`
      )
      .all(...params);

    const allRows = db
      .prepare('SELECT quantity, availability_status, last_updated_at FROM pharmacy_inventory WHERE pharmacy_id = ?')
      .all(pharmacy.id) as Array<{ quantity: number; availability_status: string; last_updated_at: string }>;

    const stats = {
      total_medicines: allRows.length,
      total_units: allRows.reduce((acc, r) => acc + r.quantity, 0),
      low_stock: allRows.filter((r) => r.availability_status === 'low_stock').length,
      out_of_stock: allRows.filter((r) => r.availability_status === 'out_of_stock').length,
      recent_updates: allRows.length,
    };

    res.json({ items, stats, pharmacy });
  });

  api.post('/inventory', requireAuth, requireRole(['pharmacy_owner']), (req: AuthenticatedRequest, res: Response) => {
    const pharmacy = getOwnedPharmacy(req.user!.id);
    if (!pharmacy) {
      res.status(404).json({ detail: 'Register your pharmacy profile before adding inventory.' });
      return;
    }

    const { medicine_id, price, quantity, availability_status, note } = req.body || {};
    const medId = Number(medicine_id);
    const priceNum = Number(price);
    const qtyNum = Number(quantity);

    if (!Number.isInteger(medId) || !Number.isFinite(priceNum) || priceNum < 0 || !Number.isInteger(qtyNum) || qtyNum < 0) {
      res.status(400).json({ detail: 'Valid medicine ID, non-negative price, and integer quantity are required.' });
      return;
    }

    const med = db.prepare('SELECT id, name FROM medicines WHERE id = ?').get(medId) as { id: number; name: string } | undefined;
    if (!med) {
      res.status(404).json({ detail: 'Medicine not found in master catalog.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM pharmacy_inventory WHERE pharmacy_id = ? AND medicine_id = ?')
      .get(pharmacy.id, medId);
    if (existing) {
      res.status(409).json({ detail: 'This medicine is already in your inventory. Use Edit or Update Stock instead.' });
      return;
    }

    const derivedStatus = deriveAvailabilityStatus(qtyNum, availability_status);
    const ins = db
      .prepare(
        `INSERT INTO pharmacy_inventory (pharmacy_id, medicine_id, price, quantity, availability_status, is_demo_data, last_updated_at)
         VALUES (?, ?, ?, ?, ?, 0, datetime('now'))`
      )
      .run(pharmacy.id, medId, Math.round(priceNum * 100) / 100, qtyNum, derivedStatus);

    const invId = Number(ins.lastInsertRowid);

    db.prepare(
      `INSERT INTO inventory_update_history (inventory_id, pharmacy_id, medicine_id, updated_by_user_id, action_type, previous_price, new_price, previous_quantity, new_quantity, previous_status, new_status, note)
       VALUES (?, ?, ?, ?, 'create', NULL, ?, NULL, ?, NULL, ?, ?)`
    ).run(
      invId,
      pharmacy.id,
      medId,
      req.user!.id,
      Math.round(priceNum * 100) / 100,
      qtyNum,
      derivedStatus,
      String(note || 'Added to pharmacy inventory').trim()
    );

    const created = db
      .prepare(
        `SELECT pi.*, m.name as medicine_name, m.brand_name, m.strength, m.dosage_form
         FROM pharmacy_inventory pi JOIN medicines m ON m.id = pi.medicine_id WHERE pi.id = ?`
      )
      .get(invId);

    res.status(201).json({ item: created, message: 'Medicine added to inventory.' });
  });

  api.put('/inventory/:id', requireAuth, requireRole(['pharmacy_owner']), (req: AuthenticatedRequest, res: Response) => {
    const pharmacy = getOwnedPharmacy(req.user!.id);
    if (!pharmacy) {
      res.status(404).json({ detail: 'Pharmacy not found.' });
      return;
    }

    const invId = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM pharmacy_inventory WHERE id = ? AND pharmacy_id = ?')
      .get(invId, pharmacy.id) as
      | {
          id: number;
          pharmacy_id: number;
          medicine_id: number;
          price: number;
          quantity: number;
          availability_status: string;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ detail: 'Inventory listing not found for your pharmacy.' });
      return;
    }

    const priceNum = req.body.price !== undefined ? Number(req.body.price) : existing.price;
    const qtyNum = req.body.quantity !== undefined ? Number(req.body.quantity) : existing.quantity;
    if (!Number.isFinite(priceNum) || priceNum < 0 || !Number.isInteger(qtyNum) || qtyNum < 0) {
      res.status(400).json({ detail: 'Price must be non-negative and quantity must be a non-negative integer.' });
      return;
    }

    const newStatus = deriveAvailabilityStatus(qtyNum, req.body.availability_status);
    const roundedPrice = Math.round(priceNum * 100) / 100;

    db.prepare(
      `UPDATE pharmacy_inventory
       SET price = ?, quantity = ?, availability_status = ?, is_demo_data = 0, last_updated_at = datetime('now')
       WHERE id = ? AND pharmacy_id = ?`
    ).run(roundedPrice, qtyNum, newStatus, invId, pharmacy.id);

    db.prepare(
      `INSERT INTO inventory_update_history (inventory_id, pharmacy_id, medicine_id, updated_by_user_id, action_type, previous_price, new_price, previous_quantity, new_quantity, previous_status, new_status, note)
       VALUES (?, ?, ?, ?, 'update', ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      invId,
      pharmacy.id,
      existing.medicine_id,
      req.user!.id,
      existing.price,
      roundedPrice,
      existing.quantity,
      qtyNum,
      existing.availability_status,
      newStatus,
      String(req.body.note || 'Inventory record updated').trim()
    );

    const updated = db
      .prepare(
        `SELECT pi.*, m.name as medicine_name, m.brand_name, m.strength, m.dosage_form
         FROM pharmacy_inventory pi JOIN medicines m ON m.id = pi.medicine_id WHERE pi.id = ?`
      )
      .get(invId);

    res.json({ item: updated, message: 'Inventory updated successfully.' });
  });

  api.delete('/inventory/:id', requireAuth, requireRole(['pharmacy_owner']), (req: AuthenticatedRequest, res: Response) => {
    const pharmacy = getOwnedPharmacy(req.user!.id);
    if (!pharmacy) {
      res.status(404).json({ detail: 'Pharmacy not found.' });
      return;
    }
    const invId = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM pharmacy_inventory WHERE id = ? AND pharmacy_id = ?')
      .get(invId, pharmacy.id) as
      | { id: number; medicine_id: number; price: number; quantity: number; availability_status: string }
      | undefined;

    if (!existing) {
      res.status(404).json({ detail: 'Inventory listing not found for your pharmacy.' });
      return;
    }

    db.prepare(
      `INSERT INTO inventory_update_history (inventory_id, pharmacy_id, medicine_id, updated_by_user_id, action_type, previous_price, new_price, previous_quantity, new_quantity, previous_status, new_status, note)
       VALUES (?, ?, ?, ?, 'delete', ?, NULL, ?, NULL, ?, NULL, 'Removed from pharmacy inventory')`
    ).run(invId, pharmacy.id, existing.medicine_id, req.user!.id, existing.price, existing.quantity, existing.availability_status);

    db.prepare('DELETE FROM pharmacy_inventory WHERE id = ? AND pharmacy_id = ?').run(invId, pharmacy.id);
    res.json({ message: 'Inventory item removed.' });
  });

  api.get('/inventory/history', requireAuth, requireRole(['pharmacy_owner']), (req: AuthenticatedRequest, res: Response) => {
    const pharmacy = getOwnedPharmacy(req.user!.id);
    if (!pharmacy) {
      res.json({ items: [] });
      return;
    }
    const items = db
      .prepare(
        `SELECT h.*, m.name as medicine_name, m.brand_name, m.strength, u.full_name as updated_by_name
         FROM inventory_update_history h
         JOIN medicines m ON m.id = h.medicine_id
         JOIN users u ON u.id = h.updated_by_user_id
         WHERE h.pharmacy_id = ?
         ORDER BY h.created_at DESC
         LIMIT 100`
      )
      .all(pharmacy.id);
    res.json({ items });
  });

  // --- Data Inaccuracy Reporting ---
  api.post('/reports', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const { pharmacy_id, medicine_id, issue_type, description } = req.body || {};
    const pharmId = Number(pharmacy_id);
    const medId = Number(medicine_id);

    if (!Number.isInteger(pharmId) || !Number.isInteger(medId) || !issue_type || !description) {
      res.status(400).json({ detail: 'Pharmacy, medicine, issue type, and description are required.' });
      return;
    }

    db.prepare(
      `INSERT INTO data_inaccuracy_reports (reporter_user_id, pharmacy_id, medicine_id, issue_type, description, status)
       VALUES (?, ?, ?, ?, ?, 'open')`
    ).run(req.user?.id ?? null, pharmId, medId, String(issue_type).trim(), String(description).trim());

    res.status(201).json({ message: 'Thank you. The data inaccuracy report has been logged for admin review.' });
  });

  // --- Admin Dashboard & Governance ---
  api.get('/admin/dashboard', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
    const totalPharmacies = (db.prepare('SELECT COUNT(*) as c FROM pharmacies').get() as { c: number }).c;
    const approvedPharmacies = (
      db.prepare("SELECT COUNT(*) as c FROM pharmacies WHERE approval_status = 'approved'").get() as { c: number }
    ).c;
    const pendingPharmacies = (
      db.prepare("SELECT COUNT(*) as c FROM pharmacies WHERE approval_status = 'pending'").get() as { c: number }
    ).c;
    const totalMedicines = (db.prepare('SELECT COUNT(*) as c FROM medicines').get() as { c: number }).c;
    const totalInventory = (db.prepare('SELECT COUNT(*) as c FROM pharmacy_inventory').get() as { c: number }).c;
    const openReports = (
      db.prepare("SELECT COUNT(*) as c FROM data_inaccuracy_reports WHERE status = 'open'").get() as { c: number }
    ).c;

    res.json({
      total_users: totalUsers,
      total_pharmacies: totalPharmacies,
      approved_pharmacies: approvedPharmacies,
      pending_pharmacies: pendingPharmacies,
      total_medicines: totalMedicines,
      total_inventory_listings: totalInventory,
      open_reports: openReports,
    });
  });

  api.get('/admin/users', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    const users = db
      .prepare('SELECT id, full_name, email, phone, role, is_active, is_demo, created_at FROM users ORDER BY created_at DESC')
      .all();
    res.json({ items: users });
  });

  api.put('/admin/users/:id/status', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const targetId = Number(req.params.id);
    if (targetId === req.user!.id) {
      res.status(400).json({ detail: 'Administrators cannot deactivate their own active account.' });
      return;
    }
    const isActive = req.body?.is_active ? 1 : 0;
    const existing = db.prepare('SELECT id, email FROM users WHERE id = ?').get(targetId) as
      | { id: number; email: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'User not found.' });
      return;
    }

    db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(isActive, targetId);
    writeAuditLog(
      req.user!.id,
      isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      'user',
      targetId,
      { email: existing.email },
      req.ip
    );

    res.json({ message: isActive ? 'User account activated.' : 'User account deactivated.' });
  });

  api.get('/admin/pharmacies', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    const items = db
      .prepare(
        `SELECT p.*, po.owner_name, u.email as owner_email, u.id as owner_user_id,
                (SELECT COUNT(*) FROM pharmacy_inventory pi WHERE pi.pharmacy_id = p.id) as inventory_count
         FROM pharmacies p
         LEFT JOIN pharmacy_owners po ON po.pharmacy_id = p.id
         LEFT JOIN users u ON u.id = po.user_id
         ORDER BY CASE WHEN p.approval_status = 'pending' THEN 0 ELSE 1 END, p.created_at DESC`
      )
      .all();
    res.json({ items });
  });

  api.get('/admin/pharmacies/pending', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    const items = db
      .prepare(
        `SELECT p.*, po.owner_name, u.email as owner_email, par.submitted_at
         FROM pharmacies p
         LEFT JOIN pharmacy_owners po ON po.pharmacy_id = p.id
         LEFT JOIN users u ON u.id = po.user_id
         LEFT JOIN pharmacy_approval_requests par ON par.pharmacy_id = p.id
         WHERE p.approval_status = 'pending'
         ORDER BY p.created_at DESC`
      )
      .all();
    res.json({ items });
  });

  api.put('/admin/pharmacies/:id/approve', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const pharmId = Number(req.params.id);
    const notes = String(req.body?.review_notes || 'Approved by administrator').trim();
    const pharm = db.prepare('SELECT id, name FROM pharmacies WHERE id = ?').get(pharmId) as
      | { id: number; name: string }
      | undefined;
    if (!pharm) {
      res.status(404).json({ detail: 'Pharmacy not found.' });
      return;
    }

    db.prepare("UPDATE pharmacies SET approval_status = 'approved', updated_at = datetime('now') WHERE id = ?").run(pharmId);
    db.prepare(
      "UPDATE pharmacy_approval_requests SET status = 'approved', reviewed_by_user_id = ?, review_notes = ?, reviewed_at = datetime('now') WHERE pharmacy_id = ?"
    ).run(req.user!.id, notes, pharmId);

    const owner = db.prepare('SELECT user_id FROM pharmacy_owners WHERE pharmacy_id = ?').get(pharmId) as
      | { user_id: number }
      | undefined;
    if (owner) {
      db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)').run(
        owner.user_id,
        'Pharmacy Approved',
        `${pharm.name} has been approved and is now visible to customers.`,
        'success'
      );
    }

    writeAuditLog(req.user!.id, 'APPROVE_PHARMACY', 'pharmacy', pharmId, { pharmacy_name: pharm.name, notes }, req.ip);
    res.json({ message: `${pharm.name} approved.` });
  });

  api.put('/admin/pharmacies/:id/reject', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const pharmId = Number(req.params.id);
    const notes = String(req.body?.review_notes || 'Application rejected after verification review').trim();
    const pharm = db.prepare('SELECT id, name FROM pharmacies WHERE id = ?').get(pharmId) as
      | { id: number; name: string }
      | undefined;
    if (!pharm) {
      res.status(404).json({ detail: 'Pharmacy not found.' });
      return;
    }

    db.prepare("UPDATE pharmacies SET approval_status = 'rejected', updated_at = datetime('now') WHERE id = ?").run(pharmId);
    db.prepare(
      "UPDATE pharmacy_approval_requests SET status = 'rejected', reviewed_by_user_id = ?, review_notes = ?, reviewed_at = datetime('now') WHERE pharmacy_id = ?"
    ).run(req.user!.id, notes, pharmId);

    const owner = db.prepare('SELECT user_id FROM pharmacy_owners WHERE pharmacy_id = ?').get(pharmId) as
      | { user_id: number }
      | undefined;
    if (owner) {
      db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)').run(
        owner.user_id,
        'Pharmacy Application Rejected',
        `${pharm.name} was not approved. Reason: ${notes}`,
        'warning'
      );
    }

    writeAuditLog(req.user!.id, 'REJECT_PHARMACY', 'pharmacy', pharmId, { pharmacy_name: pharm.name, notes }, req.ip);
    res.json({ message: `${pharm.name} rejected.` });
  });

  api.post('/admin/medicines', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const {
      name,
      brand_name,
      generic_name,
      salt_composition,
      manufacturer,
      dosage_form,
      strength,
      packaging,
      category,
      prescription_required,
      description,
    } = req.body || {};

    if (!name || !brand_name || !generic_name || !salt_composition || !manufacturer || !dosage_form || !strength || !category || !description) {
      res.status(400).json({ detail: 'All medicine fields are required.' });
      return;
    }

    try {
      const ins = db
        .prepare(
          `INSERT INTO medicines (name, brand_name, generic_name, salt_composition, manufacturer, dosage_form, strength, packaging, category, prescription_required, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          String(name).trim(),
          String(brand_name).trim(),
          String(generic_name).trim(),
          String(salt_composition).trim(),
          String(manufacturer).trim(),
          String(dosage_form).trim(),
          String(strength).trim(),
          String(packaging || 'Standard pack').trim(),
          String(category).trim(),
          prescription_required ? 1 : 0,
          String(description).trim()
        );

      const created = db.prepare('SELECT * FROM medicines WHERE id = ?').get(ins.lastInsertRowid);
      writeAuditLog(req.user!.id, 'CREATE_MEDICINE', 'medicine', Number(ins.lastInsertRowid), { name }, req.ip);
      res.status(201).json({ medicine: created, message: 'Master medicine record created.' });
    } catch {
      res.status(409).json({ detail: 'A medicine with the same name, brand, strength, and dosage form already exists.' });
    }
  });

  api.put('/admin/medicines/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const medId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM medicines WHERE id = ?').get(medId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'Medicine not found.' });
      return;
    }

    const b = req.body || {};
    db.prepare(
      `UPDATE medicines
       SET name = ?, brand_name = ?, generic_name = ?, salt_composition = ?, manufacturer = ?, dosage_form = ?, strength = ?, packaging = ?, category = ?, prescription_required = ?, description = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      String(b.name ?? existing.name).trim(),
      String(b.brand_name ?? existing.brand_name).trim(),
      String(b.generic_name ?? existing.generic_name).trim(),
      String(b.salt_composition ?? existing.salt_composition).trim(),
      String(b.manufacturer ?? existing.manufacturer).trim(),
      String(b.dosage_form ?? existing.dosage_form).trim(),
      String(b.strength ?? existing.strength).trim(),
      String(b.packaging ?? existing.packaging).trim(),
      String(b.category ?? existing.category).trim(),
      Number(b.prescription_required !== undefined ? (b.prescription_required ? 1 : 0) : existing.prescription_required),
      String(b.description ?? existing.description).trim(),
      medId
    );

    writeAuditLog(req.user!.id, 'UPDATE_MEDICINE', 'medicine', medId, { name: b.name ?? existing.name }, req.ip);
    res.json({ medicine: db.prepare('SELECT * FROM medicines WHERE id = ?').get(medId), message: 'Medicine updated.' });
  });

  api.delete('/admin/medicines/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const medId = Number(req.params.id);
    const existing = db.prepare('SELECT id, name FROM medicines WHERE id = ?').get(medId) as
      | { id: number; name: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'Medicine not found.' });
      return;
    }
    db.prepare('DELETE FROM medicines WHERE id = ?').run(medId);
    writeAuditLog(req.user!.id, 'DELETE_MEDICINE', 'medicine', medId, { name: existing.name }, req.ip);
    res.json({ message: 'Medicine deleted from master catalog.' });
  });

  api.get('/admin/inventory', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    const items = db
      .prepare(
        `SELECT pi.*, p.name as pharmacy_name, p.approval_status, m.name as medicine_name, m.brand_name, m.strength
         FROM pharmacy_inventory pi
         JOIN pharmacies p ON p.id = pi.pharmacy_id
         JOIN medicines m ON m.id = pi.medicine_id
         ORDER BY pi.last_updated_at DESC
         LIMIT 200`
      )
      .all();
    res.json({ items });
  });

  api.get('/admin/reports', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    const items = db
      .prepare(
        `SELECT r.*, p.name as pharmacy_name, m.name as medicine_name, u.full_name as reporter_name
         FROM data_inaccuracy_reports r
         JOIN pharmacies p ON p.id = r.pharmacy_id
         JOIN medicines m ON m.id = r.medicine_id
         LEFT JOIN users u ON u.id = r.reporter_user_id
         ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC`
      )
      .all();
    res.json({ items });
  });

  api.put('/admin/reports/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const reportId = Number(req.params.id);
    const { status, admin_notes } = req.body || {};
    if (!['open', 'resolved', 'dismissed'].includes(status)) {
      res.status(400).json({ detail: 'Status must be open, resolved, or dismissed.' });
      return;
    }
    db.prepare(
      "UPDATE data_inaccuracy_reports SET status = ?, admin_notes = ?, resolved_at = CASE WHEN ? != 'open' THEN datetime('now') ELSE NULL END WHERE id = ?"
    ).run(status, String(admin_notes || '').trim(), status, reportId);

    writeAuditLog(req.user!.id, 'UPDATE_REPORT_STATUS', 'report', reportId, { status }, req.ip);
    res.json({ message: 'Report status updated.' });
  });

  api.get('/admin/audit-logs', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    const items = db
      .prepare(
        `SELECT a.*, u.full_name as actor_name, u.email as actor_email
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.actor_user_id
         ORDER BY a.created_at DESC
         LIMIT 100`
      )
      .all();
    res.json({ items });
  });

  return api;
}
