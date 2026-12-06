const express = require('express');
const path = require('path');
const db = require('./db');

const ADMIN_KEY = 'admin123'; // change this to your own secret
const MAX_IDEAS = 50;        // first come, first served: only this many ideas are accepted

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Fill the category dropdown
app.get('/categories', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Categories');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load categories' });
  }
});

// How many spots are left
app.get('/limit', async (req, res) => {
  try {
    const [[row]] = await db.query('SELECT COUNT(*) AS taken FROM Ideas');
    res.json({ max: MAX_IDEAS, taken: row.taken, left: Math.max(MAX_IDEAS - row.taken, 0) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not check limit' });
  }
});

// Submit an idea
app.post('/submit', async (req, res) => {
  const { name, email, phone, college, category_id, title, description } = req.body;

  // Validation
  if (!name || !email || !phone || !college || !category_id || !title || !description) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email' });
  }
  if (!/^[0-9]{10}$/.test(phone)) {
    return res.status(400).json({ error: 'Phone must be 10 digits' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // First come, first served: stop when the limit is reached
    const [[{ total }]] = await conn.query('SELECT COUNT(*) AS total FROM Ideas');
    if (total >= MAX_IDEAS) {
      await conn.rollback();
      return res.status(403).json({ error: 'Sorry, all spots are taken. Registrations are closed.' });
    }

    // Reuse participant if email already exists
    const [existing] = await conn.query(
      'SELECT participant_id FROM Participants WHERE email = ?', [email]);
    let participantId;
    if (existing.length) {
      participantId = existing[0].participant_id;
    } else {
      const [p] = await conn.query(
        'INSERT INTO Participants (name, email, phone, college) VALUES (?, ?, ?, ?)',
        [name, email, phone, college]);
      participantId = p.insertId;
    }

    await conn.query(
      'INSERT INTO Ideas (participant_id, category_id, title, description) VALUES (?, ?, ?, ?)',
      [participantId, category_id, title, description]);

    await conn.commit();
    res.json({ message: 'Idea submitted successfully!' });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Could not save your idea' });
  } finally {
    conn.release();
  }
});

// List all ideas (JOIN)
app.get('/ideas', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT i.idea_id, p.name, p.college, c.category_name,
             i.title, i.description, i.submitted_on, i.status
      FROM Ideas i
      JOIN Participants p ON i.participant_id = p.participant_id
      JOIN Categories  c ON i.category_id    = c.category_id
      ORDER BY i.submitted_on DESC`);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load ideas' });
  }
});

// ---------- Admin routes (protected by a simple key) ----------
function requireAdmin(req, res, next) {
  if (req.headers['x-admin-key'] !== ADMIN_KEY) {
    return res.status(401).json({ error: 'Wrong admin key' });
  }
  next();
}

// All ideas with contact details (uses the IdeaDetails view)
app.get('/admin/ideas', requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM IdeaDetails ORDER BY submitted_on DESC');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load ideas' });
  }
});

// Change the status of one idea
app.put('/admin/ideas/:id/status', requireAdmin, async (req, res) => {
  const { status } = req.body;
  if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  try {
    const [result] = await db.query('UPDATE Ideas SET status = ? WHERE idea_id = ?', [status, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Idea not found' });
    res.json({ message: 'Status updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not update status' });
  }
});

// Delete ONE rejected idea
// Delete ONE rejected idea
app.delete('/admin/ideas/:id', requireAdmin, async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM Ideas WHERE idea_id = ? AND status = 'Rejected'", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Only rejected ideas can be deleted' });

    // Remove participant if they have no other ideas left
    await db.query(
      'DELETE FROM Participants WHERE participant_id NOT IN (SELECT DISTINCT participant_id FROM Ideas)'
    );

    res.json({ message: 'Idea deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete idea' });
  }
});

// Delete ALL rejected ideas
app.delete('/admin/rejected', requireAdmin, async (req, res) => {
  try {
    const [result] = await db.query("DELETE FROM Ideas WHERE status = 'Rejected'");

    // Remove any participants who no longer have ideas
    await db.query(
      'DELETE FROM Participants WHERE participant_id NOT IN (SELECT DISTINCT participant_id FROM Ideas)'
    );

    res.json({ message: `${result.affectedRows} rejected ideas deleted` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete ideas' });
  }
});

app.listen(3000, () => console.log('Server running at http://localhost:3000'));
