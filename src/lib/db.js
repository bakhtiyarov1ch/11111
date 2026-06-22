import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY;

class QueryBuilder {
  constructor(client, table) {
    this.client = client;
    this.table = table;
    this.filters = [];
    this.orderCol = null;
    this.orderAscending = true;
    this.limitVal = null;
    this.columns = '*';
  }

  eq(column, value) {
    this.filters.push((item) => item[column] === value);
    return this;
  }

  order(column, { ascending = true } = {}) {
    this.orderCol = column;
    this.orderAscending = ascending;
    return this;
  }

  limit(n) {
    this.limitVal = n;
    return this;
  }

  select(columns = '*') {
    this.columns = columns;
    return this;
  }

  async executeQuery() {
    const data = this.client.getData();
    let list = data[this.table] || [];

    for (const filter of this.filters) {
      list = list.filter(filter);
    }

    if (this.orderCol) {
      list.sort((a, b) => {
        let valA = a[this.orderCol];
        let valB = b[this.orderCol];
        if (valA === undefined || valA === null) return 1;
        if (valB === undefined || valB === null) return -1;
        if (typeof valA === 'string') {
          return this.orderAscending ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        return this.orderAscending ? valA - valB : valB - valA;
      });
    }

    if (this.limitVal !== null) {
      list = list.slice(0, this.limitVal);
    }

    if (this.columns && this.columns !== '*') {
      const cols = this.columns.split(',').map((c) => c.trim());
      list = list.map((item) => {
        const newItem = {};
        for (const col of cols) {
          newItem[col] = item[col];
        }
        return newItem;
      });
    }

    return { data: list, error: null };
  }

  async single() {
    const { data: list, error } = await this.executeQuery();
    if (error) return { data: null, error };
    if (!list || list.length === 0) {
      return { data: null, error: { message: 'Row not found', code: 'PGRST116' } };
    }
    return { data: list[0], error: null };
  }

  then(onfulfilled, onrejected) {
    return this.executeQuery().then(
      (res) => {
        if (onfulfilled) return onfulfilled(res);
        return res;
      },
      (err) => {
        if (onrejected) return onrejected(err);
        throw err;
      }
    );
  }

  async insert(rows) {
    const data = this.client.getData();
    const tableData = data[this.table] || [];
    const insertedRows = [];

    for (const row of rows) {
      if (this.table === 'users' && row.email) {
        if (tableData.some((u) => u.email === row.email)) {
          const errorBuilder = new QueryBuilder(this.client, this.table);
          errorBuilder.executeQuery = async () => {
            return {
              data: null,
              error: { message: 'duplicate key value violates unique constraint', code: '23505' },
            };
          };
          return errorBuilder;
        }
      }

      const newRow = {
        id: Date.now() + Math.floor(Math.random() * 100000),
        created_at: new Date().toISOString(),
        ...row,
      };
      tableData.push(newRow);
      insertedRows.push(newRow);
    }

    data[this.table] = tableData;
    this.client.saveData(data);

    const resultBuilder = new QueryBuilder(this.client, this.table);
    resultBuilder.executeQuery = async () => {
      let list = [...insertedRows];
      if (resultBuilder.columns && resultBuilder.columns !== '*') {
        const cols = resultBuilder.columns.split(',').map((c) => c.trim());
        list = list.map((item) => {
          const newItem = {};
          for (const col of cols) {
            newItem[col] = item[col];
          }
          return newItem;
        });
      }
      return { data: list, error: null };
    };
    return resultBuilder;
  }

  async update(changes) {
    const data = this.client.getData();
    let tableData = data[this.table] || [];

    const indicesToUpdate = [];
    for (let i = 0; i < tableData.length; i++) {
      let matches = true;
      for (const filter of this.filters) {
        if (!filter(tableData[i])) {
          matches = false;
          break;
        }
      }
      if (matches) {
        indicesToUpdate.push(i);
      }
    }

    const updatedRows = [];
    for (const index of indicesToUpdate) {
      tableData[index] = {
        ...tableData[index],
        ...changes,
      };
      updatedRows.push(tableData[index]);
    }

    data[this.table] = tableData;
    this.client.saveData(data);

    const resultBuilder = new QueryBuilder(this.client, this.table);
    resultBuilder.executeQuery = async () => {
      return { data: updatedRows, error: null };
    };
    return resultBuilder;
  }

  async upsert(rows, options = {}) {
    const data = this.client.getData();
    const tableData = data[this.table] || [];
    const onConflictCol = options.onConflict;

    const items = Array.isArray(rows) ? rows : [rows];

    for (const row of items) {
      let index = -1;
      if (onConflictCol) {
        index = tableData.findIndex((item) => item[onConflictCol] === row[onConflictCol]);
      }

      if (index !== -1) {
        tableData[index] = {
          ...tableData[index],
          ...row,
        };
      } else {
        tableData.push({
          id: Date.now() + Math.floor(Math.random() * 100000),
          created_at: new Date().toISOString(),
          ...row,
        });
      }
    }

    data[this.table] = tableData;
    this.client.saveData(data);

    return { data: null, error: null };
  }
}

class LocalDBClient {
  constructor() {
    this.filePath = path.join(process.cwd(), 'db-local.json');
    this.initFile();
  }

  initFile() {
    if (!fs.existsSync(this.filePath)) {
      const initialData = {
        users: [],
        alignments: [],
        activities: [],
      };
      fs.writeFileSync(this.filePath, JSON.stringify(initialData, null, 2), 'utf8');
    }

    try {
      const data = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@dna.local';
      const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

      const adminExists = data.users.some((u) => u.email === adminEmail);
      if (!adminExists) {
        const hashed = bcrypt.hashSync(adminPassword, 10);
        data.users.push({
          id: Date.now() + Math.floor(Math.random() * 1000),
          email: adminEmail,
          password: hashed,
          role: 'admin',
          name: 'Administrator',
          photo_url: null,
          created_at: new Date().toISOString(),
        });
        fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf8');
      }
    } catch (e) {
      console.error('Failed to init local database file:', e);
    }
  }

  getData() {
    try {
      return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    } catch {
      return { users: [], alignments: [], activities: [] };
    }
  }

  saveData(data) {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
      console.error('Failed to write local database file:', e);
    }
  }

  from(table) {
    return new QueryBuilder(this, table);
  }
}

let _client = null;

function getClient() {
  if (_client) return _client;

  const isPlaceholderUrl = !supabaseUrl || supabaseUrl.includes('your-project-id') || supabaseUrl.includes('your-project.supabase.co');
  const isPlaceholderKey = !supabaseKey || supabaseKey.includes('your-service-role-key-here') || supabaseKey.includes('your-service-role-key') || supabaseKey.includes('your-anon-key');

  if (isPlaceholderUrl || isPlaceholderKey) {
    console.log('Using Local JSON Database Fallback because Supabase credentials are placeholder or missing.');
    _client = new LocalDBClient();
    return _client;
  }

  try {
    _client = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (error) {
    console.warn('Failed to initialize Supabase client, falling back to Local JSON DB. Error:', error);
    _client = new LocalDBClient();
  }

  return _client;
}

export async function openDB() {
  return getClient();
}
