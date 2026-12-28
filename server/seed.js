const { db, getWeekBounds, syncVehicleDriverAssignment } = require('./db');
const { hashPassword, verifyPassword } = require('./auth');

function addDays(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function seedDatabase() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) {
    if (process.env.NODE_ENV === 'production') {
      const users = db.prepare('SELECT id, password_hash FROM users').all();
      const knownDemoPasswords = ['admin123', 'driver123', 'TransportAdmin2026!', 'RaviDriver2026!', 'SenthilDriver2026!', 'KarthikDriver2026!'];
      if (users.some((user) => knownDemoPasswords.some((password) => verifyPassword(password, user.password_hash)))) {
        throw new Error('Production startup stopped: replace all demo account passwords before deployment.');
      }
    }
    return false;
  }

  if (process.env.NODE_ENV === 'production') {
    const adminEmail = String(process.env.ADMIN_INITIAL_EMAIL || '').trim();
    const adminPassword = String(process.env.ADMIN_INITIAL_PASSWORD || '');
    if (!adminEmail || adminPassword.length < 12) {
      throw new Error('First production startup requires ADMIN_INITIAL_EMAIL and ADMIN_INITIAL_PASSWORD (at least 12 characters). Remove these secrets after the admin account is created.');
    }
    db.prepare(
      `INSERT INTO users (username, email, password_hash, role, name, driver_id)
       VALUES ('admin', ?, ?, 'admin', 'Administrator', NULL)`
    ).run(adminEmail, hashPassword(adminPassword));
    return true;
  }

  // 1. Admin account
  db.prepare(
    `INSERT INTO users (username, email, password_hash, role, name, driver_id)
     VALUES (?, ?, ?, 'admin', ?, NULL)`
  ).run('admin', 'admin@maruthitransport.com', hashPassword('TransportAdmin2026!'), 'Maruthi Admin');

  // 2. Vehicles (with Fitness, Pollution, Tax, Insurance, Permit expiry dates)
  const insertVehicle = db.prepare(
    `INSERT INTO vehicles (vehicle_no, vehicle_model, fitness_expiry, pollution_expiry, tax_expiry, insurance_expiry, permit_expiry)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const v1 = insertVehicle.run(
    'TN 09 AB 4521',
    'Ashok Leyland 2820 Tipper',
    addDays(240),
    addDays(110),
    addDays(75),
    addDays(19), // Expiring soon alert!
    addDays(320)
  ).lastInsertRowid;
  const v2 = insertVehicle.run(
    'TN 11 CD 7890',
    'Tata Signa 2823.K',
    addDays(180),
    addDays(-4), // Expired alert!
    addDays(95),
    addDays(210),
    addDays(260)
  ).lastInsertRowid;
  const v3 = insertVehicle.run(
    'TN 22 EF 3314',
    'BharatBenz 2823C Tipper',
    addDays(310),
    addDays(140),
    addDays(22), // Expiring soon alert!
    addDays(290),
    addDays(400)
  ).lastInsertRowid;

  // 3. Drivers + linked user accounts
  const insertDriver = db.prepare(
    `INSERT INTO drivers (name, license_no, phone, address, vehicle_id)
     VALUES (?, ?, ?, ?, ?)`
  );
  const insertUser = db.prepare(
    `INSERT INTO users (username, email, password_hash, role, name, driver_id)
     VALUES (?, ?, ?, 'driver', ?, ?)`
  );

  const d1 = insertDriver.run(
    'Ravi Kumar',
    'TN09-2019004512',
    '9840112233',
    'No. 14, Anna Nagar, Chennai',
    v1
  ).lastInsertRowid;
  insertUser.run('ravi', 'ravi@maruthitransport.com', hashPassword('RaviDriver2026!'), 'Ravi Kumar', d1);
  syncVehicleDriverAssignment({ vehicleId: v1, driverId: d1 });

  const d2 = insertDriver.run(
    'Senthil Murugan',
    'TN11-2020007823',
    '9840556677',
    '22, Tambaram East, Chennai',
    v2
  ).lastInsertRowid;
  insertUser.run(
    'senthil',
    'senthil@maruthitransport.com',
    hashPassword('SenthilDriver2026!'),
    'Senthil Murugan',
    d2
  );
  syncVehicleDriverAssignment({ vehicleId: v2, driverId: d2 });

  const d3 = insertDriver.run(
    'Karthik Raj',
    'TN22-2018003319',
    '9840889900',
    '48, Chromepet, Chennai',
    v3
  ).lastInsertRowid;
  insertUser.run(
    'karthik',
    'karthik@maruthitransport.com',
    hashPassword('KarthikDriver2026!'),
    'Karthik Raj',
    d3
  );
  syncVehicleDriverAssignment({ vehicleId: v3, driverId: d3 });

  // 4. Home -> Clients
  const insertClient = db.prepare(
    `INSERT INTO clients (name, phone, site, material, total_loads, amount_per_load, total_amount, date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const c1 = insertClient.run(
    'Sri Lakshmi Builders',
    '9444012345',
    'Porur Phase 2 Site',
    'M Sand',
    12,
    6500,
    78000,
    addDays(-12),
    'Regular weekly supply'
  ).lastInsertRowid;
  const c2 = insertClient.run(
    'Kaveri Infrastructure',
    '9444298765',
    'OMR IT Corridor',
    'Blue Metals',
    10,
    7200,
    72000,
    addDays(-9),
    '20mm & 12mm blue metals'
  ).lastInsertRowid;
  const c3 = insertClient.run(
    'Velmurugan Constructions',
    '9841045678',
    'Avadi Housing Unit',
    'Savudu',
    8,
    4200,
    33600,
    addDays(-6),
    'Foundation earth filling'
  ).lastInsertRowid;
  const c4 = insertClient.run(
    'Annai Road Works',
    '9790123456',
    'Sriperumbudur Bypass',
    'Hot Milling',
    6,
    8500,
    51000,
    addDays(-3),
    'Night unloading permitted'
  ).lastInsertRowid;

  // 5. Orders (assigned via vehicle -> automatically linked to driver!)
  const insertOrder = db.prepare(
    `INSERT INTO orders (
      order_code, client_id, client_name, client_phone, site, address,
      order_date, material, vehicle_id, vehicle_no, driver_id, driver_name,
      load_count, completed_loads, amount_per_load, total_amount, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const o1 = insertOrder.run(
    'MT-1001',
    c1,
    'Sri Lakshmi Builders',
    '9444012345',
    'Porur Phase 2 Site',
    'Plot 45, Mount Poonamallee Rd, Porur, Chennai',
    addDays(-5),
    'M Sand',
    v1,
    'TN 09 AB 4521',
    d1,
    'Ravi Kumar',
    3,
    3,
    6500,
    19500,
    'Completed',
    'Gate 2 entry'
  ).lastInsertRowid;

  const o2 = insertOrder.run(
    'MT-1002',
    c2,
    'Kaveri Infrastructure',
    '9444298765',
    'OMR IT Corridor',
    'Block B, Sholinganallur Main Rd, Chennai',
    addDays(-3),
    'Blue Metals',
    v2,
    'TN 11 CD 7890',
    d2,
    'Senthil Murugan',
    3,
    2,
    7200,
    21600,
    'In Progress',
    'Call site engineer before arrival'
  ).lastInsertRowid;

  const o3 = insertOrder.run(
    'MT-1003',
    c3,
    'Velmurugan Constructions',
    '9841045678',
    'Avadi Housing Unit',
    'Survey No 112, Poonamallee-Avadi Rd',
    addDays(-1),
    'Savudu',
    v1,
    'TN 09 AB 4521',
    d1,
    'Ravi Kumar',
    2,
    1,
    4200,
    8400,
    'In Progress',
    'Morning trip preferred'
  ).lastInsertRowid;

  const o4 = insertOrder.run(
    'MT-1004',
    c4,
    'Annai Road Works',
    '9790123456',
    'Sriperumbudur Bypass',
    'NH-48 KM 38, Sriperumbudur',
    addDays(0),
    'Hot Milling',
    v3,
    'TN 22 EF 3314',
    d3,
    'Karthik Raj',
    2,
    0,
    8500,
    17000,
    'Pending',
    'Unloading near culvert'
  ).lastInsertRowid;

  const o5 = insertOrder.run(
    'MT-1005',
    c1,
    'Sri Lakshmi Builders',
    '9444012345',
    'Porur Phase 2 Site',
    'Plot 45, Mount Poonamallee Rd, Porur, Chennai',
    addDays(0),
    'P Sand',
    v1,
    'TN 09 AB 4521',
    d1,
    'Ravi Kumar',
    2,
    0,
    6800,
    13600,
    'Pending',
    'Deliver to plastering yard'
  ).lastInsertRowid;

  const o6 = insertOrder.run(
    'MT-1006',
    c2,
    'Kaveri Infrastructure',
    '9444298765',
    'OMR IT Corridor',
    'Block B, Sholinganallur Main Rd, Chennai',
    addDays(-2),
    'Gravel',
    v3,
    'TN 22 EF 3314',
    d3,
    'Karthik Raj',
    2,
    2,
    5800,
    11600,
    'Completed',
    'Completed on schedule'
  ).lastInsertRowid;

  // 6. Load Completions (₹500 per completed load!)
  const insertComp = db.prepare(
    `INSERT INTO load_completions (
      order_id, order_code, driver_id, driver_name, vehicle_no, client_name,
      site, material, load_number, salary_amount, completed_at, week_start, salary_paid, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 500, ?, ?, ?, ?)`
  );

  const prevWeek = getWeekBounds(addDays(-7));
  const currWeek = getWeekBounds(addDays(0));

  // o1: 3 loads by Ravi (last week, paid)
  insertComp.run(o1, 'MT-1001', d1, 'Ravi Kumar', 'TN 09 AB 4521', 'Sri Lakshmi Builders', 'Porur Phase 2 Site', 'M Sand', 1, `${addDays(-7)} 10:15:00`, prevWeek.weekStart, 1, addDays(-4));
  insertComp.run(o1, 'MT-1001', d1, 'Ravi Kumar', 'TN 09 AB 4521', 'Sri Lakshmi Builders', 'Porur Phase 2 Site', 'M Sand', 2, `${addDays(-7)} 14:30:00`, prevWeek.weekStart, 1, addDays(-4));
  insertComp.run(o1, 'MT-1001', d1, 'Ravi Kumar', 'TN 09 AB 4521', 'Sri Lakshmi Builders', 'Porur Phase 2 Site', 'M Sand', 3, `${addDays(-6)} 11:05:00`, getWeekBounds(addDays(-6)).weekStart, 0, null);

  // o2: 2 loads by Senthil (this week)
  insertComp.run(o2, 'MT-1002', d2, 'Senthil Murugan', 'TN 11 CD 7890', 'Kaveri Infrastructure', 'OMR IT Corridor', 'Blue Metals', 1, `${addDays(-2)} 09:40:00`, getWeekBounds(addDays(-2)).weekStart, 0, null);
  insertComp.run(o2, 'MT-1002', d2, 'Senthil Murugan', 'TN 11 CD 7890', 'Kaveri Infrastructure', 'OMR IT Corridor', 'Blue Metals', 2, `${addDays(-1)} 16:20:00`, getWeekBounds(addDays(-1)).weekStart, 0, null);

  // o3: 1 load by Ravi (this week)
  insertComp.run(o3, 'MT-1003', d1, 'Ravi Kumar', 'TN 09 AB 4521', 'Velmurugan Constructions', 'Avadi Housing Unit', 'Savudu', 1, `${addDays(0)} 08:30:00`, currWeek.weekStart, 0, null);

  // o6: 2 loads by Karthik (this week)
  insertComp.run(o6, 'MT-1006', d3, 'Karthik Raj', 'TN 22 EF 3314', 'Kaveri Infrastructure', 'OMR IT Corridor', 'Gravel', 1, `${addDays(-2)} 12:10:00`, getWeekBounds(addDays(-2)).weekStart, 0, null);
  insertComp.run(o6, 'MT-1006', d3, 'Karthik Raj', 'TN 22 EF 3314', 'Kaveri Infrastructure', 'OMR IT Corridor', 'Gravel', 2, `${addDays(-1)} 15:45:00`, getWeekBounds(addDays(-1)).weekStart, 0, null);

  // Record payout for Ravi's previous week (2 loads = ₹1,000 paid)
  db.prepare(
    `INSERT INTO driver_salary_payouts (driver_id, week_start, week_end, loads_count, amount_per_load, total_amount, paid_amount, status, payment_mode, paid_date, notes)
     VALUES (?, ?, ?, 2, 500, 1000, 1000, 'Paid', 'UPI', ?, 'Settled weekly salary')`
  ).run(d1, prevWeek.weekStart, prevWeek.weekEnd, addDays(-4));

  // 7. Client Payments
  const insertPay = db.prepare(
    `INSERT INTO payments (client_id, order_id, client_name, phone, site, payment_mode, payment_status, amount_paid, total_amount, payment_date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertPay.run(c1, o1, 'Sri Lakshmi Builders', '9444012345', 'Porur Phase 2 Site', 'Bank Transfer', 'Paid', 19500, 19500, addDays(-4), 'NEFT Ref #44821');
  insertPay.run(c2, o2, 'Kaveri Infrastructure', '9444298765', 'OMR IT Corridor', 'UPI', 'Partial', 12000, 21600, addDays(-2), 'Balance after final load');
  insertPay.run(c3, o3, 'Velmurugan Constructions', '9841045678', 'Avadi Housing Unit', 'Cash', 'Partial', 4200, 8400, addDays(-1), 'Advance paid');
  insertPay.run(c4, o4, 'Annai Road Works', '9790123456', 'Sriperumbudur Bypass', 'Bank Transfer', 'Pending', 0, 17000, addDays(0), 'Invoice shared');
  insertPay.run(c2, o6, 'Kaveri Infrastructure', '9444298765', 'OMR IT Corridor', 'UPI', 'Paid', 11600, 11600, addDays(-1), 'Settled in full');

  // 8. Expenses (tyre puncture, diesel, loading, food)
  const insertExp = db.prepare(
    `INSERT INTO expenses (expense_type, amount, expense_date, vehicle_id, vehicle_no, driver_id, driver_name, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertExp.run('Diesel', 6200, addDays(-6), v1, 'TN 09 AB 4521', d1, 'Ravi Kumar', 'Full tank before Porur trips');
  insertExp.run('Loading', 1500, addDays(-5), v1, 'TN 09 AB 4521', d1, 'Ravi Kumar', 'Quarry loader charges');
  insertExp.run('Food', 450, addDays(-5), v1, 'TN 09 AB 4521', d1, 'Ravi Kumar', 'Driver meal allowance');
  insertExp.run('Diesel', 5800, addDays(-3), v2, 'TN 11 CD 7890', d2, 'Senthil Murugan', 'OMR corridor run');
  insertExp.run('Tyre Puncture', 900, addDays(-2), v2, 'TN 11 CD 7890', d2, 'Senthil Murugan', 'Rear inner tyre repair');
  insertExp.run('Diesel', 5100, addDays(-2), v3, 'TN 22 EF 3314', d3, 'Karthik Raj', 'Gravel trip fuel');
  insertExp.run('Food', 400, addDays(-1), v3, 'TN 22 EF 3314', d3, 'Karthik Raj', 'Breakfast & lunch');
  insertExp.run('Loading', 1200, addDays(0), v1, 'TN 09 AB 4521', d1, 'Ravi Kumar', 'Savudu quarry loading');

  return true;
}

if (require.main === module) {
  const created = seedDatabase();
  console.log(created ? 'Seeded Maruthi Transport database.' : 'Database already contains data.');
}

module.exports = { seedDatabase };
