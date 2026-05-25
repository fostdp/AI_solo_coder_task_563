import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '../../data/database.sqlite');

let db: sqlite3.Database | null = null;

export const initDatabase = (): Promise<sqlite3.Database> => {
  return new Promise(async (resolve, reject) => {
    const fs = await import('fs');
    const dataDir = path.join(__dirname, '../../data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('Failed to open database:', err);
        reject(err);
        return;
      }
      console.log('Database opened successfully');

      db!.run(`
        CREATE TABLE IF NOT EXISTS snapshots (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          current REAL NOT NULL,
          flow_rate REAL NOT NULL,
          membrane_potential REAL NOT NULL,
          boundary_layer_thickness REAL NOT NULL,
          concentration_data TEXT NOT NULL,
          iv_curve_data TEXT,
          limiting_current REAL,
          coupled_solution TEXT,
          max_concentration_polarization REAL,
          membrane_potential_mv REAL,
          ohmic_potential REAL,
          overpotential REAL,
          total_voltage REAL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          console.error('Failed to create table:', err);
          reject(err);
          return;
        }
        console.log('Table created or already exists');
        resolve(db!);
      });
    });
  });
};

export const getDatabase = (): sqlite3.Database => {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
};

export const closeDatabase = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (db) {
      db.close((err) => {
        if (err) {
          console.error('Failed to close database:', err);
          reject(err);
          return;
        }
        console.log('Database closed');
        resolve();
      });
    } else {
      resolve();
    }
  });
};
