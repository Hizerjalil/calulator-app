// routes/products.js
const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// GET /api/products?category=&search=&featured=
router.get('/', async (req, res) => {
  const { category, search, featured } = req.query;

  let sql = `
    SELECT p.id, p.name, p.short_description, p.price, p.image, p.stock, p.featured,
           c.name AS category
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE 1 = 1
  `;
  const params = [];

  if (category) {
    sql += ' AND c.name = ?';
    params.push(category);
  }
  if (search) {
    sql += ' AND (p.name LIKE ? OR p.short_description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (featured === 'true') {
    sql += ' AND p.featured = 1';
  }

  sql += ' ORDER BY p.id ASC';

  try {
    const db = await getDb();
    const products = await db.all(sql, ...params);
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/products/categories
router.get('/categories', async (req, res) => {
  try {
    const db = await getDb();
    const categories = await db.all('SELECT id, name FROM categories ORDER BY name ASC');
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const product = await db.get(
      `SELECT p.*, c.name AS category
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      req.params.id
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
