const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: 'localhost',
  port: 3307,
  user: 'root',
  password: 'Kishan@2005',
  database: 'idea_db',
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = pool;
