// db.js
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');

const DB_PATH = path.join(__dirname, 'store.db');

let dbPromise;

async function getDb() {
  if (!dbPromise) {
    dbPromise = open({
      filename: DB_PATH,
      driver: sqlite3.Database
    }).then(async (db) => {
      await db.run('PRAGMA journal_mode = WAL');
      await db.run('PRAGMA foreign_keys = ON');
      return db;
    });
  }
  return dbPromise;
}

async function init() {
  const db = await getDb();
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      short_description TEXT NOT NULL,
      full_description TEXT NOT NULL,
      price REAL NOT NULL,
      category_id INTEGER NOT NULL,
      image TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      shipping_name TEXT,
      shipping_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS otps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      otp TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  await seed();
}

async function seed() {
  const db = await getDb();
  const productCount = await db.get('SELECT COUNT(*) AS c FROM products');
  if (productCount.c > 0) return; // already seeded

  const categories = ['Electronics', 'Fashion', 'Home & Kitchen', 'Books', 'Sports'];
  const categoryIds = {};
  
  for (const name of categories) {
    const result = await db.run('INSERT INTO categories (name) VALUES (?)', name);
    categoryIds[name] = result.lastID;
  }

  const products = [
    {
      name: 'Wireless Bluetooth Headphones',
      short_description: 'Over-ear headphones with noise cancellation.',
      full_description: 'Experience immersive sound with these wireless over-ear headphones. Features active noise cancellation, 30-hour battery life, plush ear cushions, and a foldable design for easy travel. Includes a carrying case and USB-C charging cable.',
      price: 59.99,
      category_id: categoryIds['Electronics'],
      image: '🎧',
      stock: 25,
      featured: 1,
    },
    {
      name: 'Smart Fitness Watch',
      short_description: 'Track steps, heart rate, and sleep.',
      full_description: 'A sleek smart fitness watch with heart-rate monitoring, sleep tracking, step counting, and smartphone notifications. Water-resistant up to 50m with a 7-day battery life. Compatible with iOS and Android.',
      price: 89.99,
      category_id: categoryIds['Electronics'],
      image: '⌚',
      stock: 15,
      featured: 1,
    },
    {
      name: 'Portable Bluetooth Speaker',
      short_description: 'Compact speaker with rich bass.',
      full_description: 'This portable Bluetooth speaker delivers powerful, room-filling sound in a compact, waterproof design. 12-hour battery life, built-in microphone for calls, and pairs with two devices at once.',
      price: 34.99,
      category_id: categoryIds['Electronics'],
      image: '🔊',
      stock: 40,
      featured: 0,
    },
    {
      name: "Men's Classic Denim Jacket",
      short_description: 'Timeless denim jacket for everyday wear.',
      full_description: 'A durable, classic-fit denim jacket made from premium cotton denim. Features button closures, chest pockets, and a versatile wash that pairs with any outfit. Available in true-to-size fits.',
      price: 49.99,
      category_id: categoryIds['Fashion'],
      image: '🧥',
      stock: 30,
      featured: 1,
    },
    {
      name: "Women's Running Shoes",
      short_description: 'Lightweight shoes for daily runs.',
      full_description: 'Engineered for comfort and performance, these running shoes feature breathable mesh uppers, responsive cushioning, and a durable rubber outsole for reliable traction on any surface.',
      price: 74.99,
      category_id: categoryIds['Fashion'],
      image: '👟',
      stock: 20,
      featured: 0,
    },
    {
      name: 'Non-Stick Cookware Set (10-Piece)',
      short_description: 'Complete cookware set for the kitchen.',
      full_description: 'This 10-piece non-stick cookware set includes frying pans, saucepans, and a stockpot, all with heat-resistant handles and tempered glass lids. Dishwasher safe and compatible with all stovetops including induction.',
      price: 129.99,
      category_id: categoryIds['Home & Kitchen'],
      image: '🍳',
      stock: 12,
      featured: 1,
    },
    {
      name: 'Automatic Coffee Maker',
      short_description: 'Brew fresh coffee in minutes.',
      full_description: 'A programmable automatic coffee maker with a 12-cup glass carafe, brew-strength control, and a 24-hour timer so your coffee is ready when you wake up. Reusable filter included.',
      price: 44.99,
      category_id: categoryIds['Home & Kitchen'],
      image: '☕',
      stock: 18,
      featured: 0,
    },
    {
      name: 'The Art of Clean Code',
      short_description: 'A practical guide to writing better software.',
      full_description: 'This book covers practical principles for writing clean, maintainable code, including naming conventions, function design, testing strategies, and refactoring techniques for real-world projects.',
      price: 24.99,
      category_id: categoryIds['Books'],
      image: '📘',
      stock: 50,
      featured: 0,
    },
    {
      name: 'Yoga Mat with Carrying Strap',
      short_description: 'Non-slip mat for yoga and workouts.',
      full_description: 'A premium 6mm-thick yoga mat made from eco-friendly TPE material. Features a non-slip textured surface, lightweight design, and comes with a carrying strap for easy transport.',
      price: 27.99,
      category_id: categoryIds['Sports'],
      image: '🧘',
      stock: 35,
      featured: 1,
    },
    {
      name: 'Adjustable Dumbbell Set',
      short_description: 'Space-saving dumbbells for home workouts.',
      full_description: 'This adjustable dumbbell set lets you switch between multiple weight settings in seconds, replacing a full rack of dumbbells. Durable construction with a comfortable, non-slip grip.',
      price: 149.99,
      category_id: categoryIds['Sports'],
      image: '🏋️',
      stock: 8,
      featured: 0,
    },
    {
      name: 'Slim Leather Wallet',
      short_description: 'Minimalist wallet with RFID protection.',
      full_description: 'Crafted from genuine leather, this slim wallet holds up to 8 cards plus cash, with built-in RFID-blocking technology to protect your cards from electronic theft.',
      price: 19.99,
      category_id: categoryIds['Fashion'],
      image: '👛',
      stock: 60,
      featured: 0,
    },
    {
      name: 'Mystery Novel Boxset (3 Books)',
      short_description: 'A gripping mystery trilogy.',
      full_description: 'Dive into a gripping three-book mystery series full of twists, suspense, and unforgettable characters. Perfect for fans of crime fiction and page-turning thrillers.',
      price: 32.99,
      category_id: categoryIds['Books'],
      image: '📚',
      stock: 22,
      featured: 0,
    },
  ];

  for (const p of products) {
    await db.run(`
      INSERT INTO products
        (name, short_description, full_description, price, category_id, image, stock, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, p.name, p.short_description, p.full_description, p.price, p.category_id, p.image, p.stock, p.featured);
  }

  console.log(`Seeded ${categories.length} categories and ${products.length} products.`);
}

module.exports = {
  getDb,
  init
};
