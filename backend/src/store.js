import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const COLLECTIONS = ['users', 'templates', 'reviewAssignments', 'reviewResponses', 'feedbackRequests', 'feedbackResponses', 'aiSummaries', 'notifications', 'responses'];
const emptyDb = () => Object.fromEntries(COLLECTIONS.map((name) => [name, []]));

export class JsonStore {
  #filePath;
  #queue = Promise.resolve();
  constructor(filePath) { this.#filePath = path.resolve(filePath); }
  async #read() {
    try {
      const parsed = JSON.parse(await readFile(this.#filePath, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid DB JSON.');
      const result = { ...emptyDb(), ...parsed };
      for (const name of COLLECTIONS) if (!Array.isArray(result[name])) throw new Error(`Database ${name} must be an array.`);
      return result;
    } catch (error) { if (error.code === 'ENOENT') return emptyDb(); throw error; }
  }
  async #write(data) {
    await mkdir(path.dirname(this.#filePath), { recursive: true });
    const temp = `${this.#filePath}.${process.pid}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(data, null, 2) + '\n');
    await rename(temp, this.#filePath);
  }
  async read(callback) { await this.#queue; return callback(await this.#read()); }
  async transaction(callback) {
    const run = this.#queue.then(async () => {
      const db = await this.#read();
      const result = await callback(db);
      if (result?.changed !== false) await this.#write(db);
      return result;
    });
    this.#queue = run.then(() => undefined, () => undefined);
    return run;
  }
  async list(collection, filters = {}) {
    return this.read((db) => db[collection].filter((entry) => Object.entries(filters).every(([key, val]) => String(entry[key]) === String(val))));
  }
  async get(collection, id) { return this.read((db) => db[collection].find((item) => item.id === id) ?? null); }
  async create(collection, payload) {
    return this.transaction((db) => {
      const id = payload.id || randomUUID();
      if (db[collection].some((item) => item.id === id)) return { changed: false, conflict: true };
      const entity = { ...payload, id };
      db[collection].push(entity);
      return { changed: true, entity };
    });
  }
  async update(collection, id, patch, { replace = false } = {}) {
    return this.transaction((db) => {
      const index = db[collection].findIndex((item) => item.id === id);
      if (index < 0) return { changed: false, missing: true };
      const old = db[collection][index];
      const entity = replace ? { ...patch, id } : { ...old, ...patch, id };
      db[collection][index] = entity;
      return { changed: true, entity };
    });
  }
  async delete(collection, id) {
    return this.transaction((db) => {
      const index = db[collection].findIndex((item) => item.id === id);
      if (index < 0) return { changed: false, missing: true };
      db[collection].splice(index, 1);
      return { changed: true };
    });
  }
}
