'use strict';
// Dwa magazyny o tym samym interfejsie:
// - Vercel Blob (produkcja, gdy jest BLOB_READ_WRITE_TOKEN),
// - pliki na dysku (testy lokalne, gdy jest LOCAL_STORE_DIR).
// Każde losowanie to osobny plik zakładany "tylko jeśli nie istnieje" - to blokuje ponowne losowanie.

const ROUNDS = 'rounds/';
const DRAWS = 'draws/';

function blobStore() {
  const { put, list, del, get } = require('@vercel/blob');
  const opts = { access: 'private' };
  const roundCache = new Map();

  async function readJson(pathname) {
    const r = await get(pathname, { ...opts, useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  }

  async function listAll(prefix) {
    const out = [];
    let cursor;
    do {
      const res = await list({ prefix, cursor, limit: 1000 });
      out.push(...res.blobs);
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    return out;
  }

  return {
    async getCurrentRound() {
      const blobs = await listAll(ROUNDS);
      if (!blobs.length) return null;
      blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
      const p = blobs[0].pathname;
      if (!roundCache.has(p)) {
        const data = await readJson(p);
        if (!data) return null;
        roundCache.set(p, data);
      }
      return roundCache.get(p);
    },
    async createRound(round) {
      await put(ROUNDS + round.id + '.json', JSON.stringify(round), {
        ...opts, addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json'
      });
    },
    async listDraws(roundId) {
      const blobs = await listAll(DRAWS + roundId + '/');
      const map = {};
      for (const b of blobs) {
        const s = b.pathname.slice((DRAWS + roundId + '/').length).replace(/\.json$/, '');
        map[s] = new Date(b.uploadedAt).toISOString();
      }
      return map;
    },
    async createDraw(roundId, s, payload) {
      const pathname = DRAWS + roundId + '/' + s + '.json';
      try {
        await put(pathname, JSON.stringify(payload), {
          ...opts, addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json'
        });
        return true;
      } catch (err) {
        // Plik już jest: albo ktoś już losował, albo to nasz własny zapis ponowiony po zerwanym połączeniu.
        const existing = await readJson(pathname).catch(() => null);
        if (existing) return existing.nonce === payload.nonce;
        throw err;
      }
    },
    async deleteAll() {
      const blobs = await listAll('');
      for (let i = 0; i < blobs.length; i += 500) {
        await del(blobs.slice(i, i + 500).map(b => b.url));
      }
      roundCache.clear();
    }
  };
}

function fsStore(dir) {
  const fs = require('fs');
  const path = require('path');
  const full = p => path.join(dir, p);
  const listFiles = prefix => {
    const d = full(prefix);
    if (!fs.existsSync(d)) return [];
    return fs.readdirSync(d).map(f => ({ name: f, mtime: fs.statSync(path.join(d, f)).mtime }));
  };
  return {
    async getCurrentRound() {
      const files = listFiles(ROUNDS).sort((a, b) => b.mtime - a.mtime);
      if (!files.length) return null;
      return JSON.parse(fs.readFileSync(full(ROUNDS + files[0].name), 'utf8'));
    },
    async createRound(round) {
      fs.mkdirSync(full(ROUNDS), { recursive: true });
      fs.writeFileSync(full(ROUNDS + round.id + '.json'), JSON.stringify(round), { flag: 'wx' });
    },
    async listDraws(roundId) {
      const map = {};
      for (const f of listFiles(DRAWS + roundId + '/')) map[f.name.replace(/\.json$/, '')] = f.mtime.toISOString();
      return map;
    },
    async createDraw(roundId, s, payload) {
      fs.mkdirSync(full(DRAWS + roundId), { recursive: true });
      const p = full(DRAWS + roundId + '/' + s + '.json');
      try {
        fs.writeFileSync(p, JSON.stringify(payload), { flag: 'wx' });
        return true;
      } catch (err) {
        if (err.code !== 'EEXIST') throw err;
        return JSON.parse(fs.readFileSync(p, 'utf8')).nonce === payload.nonce;
      }
    },
    async deleteAll() {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
    }
  };
}

let cached;
function getStore() {
  if (cached) return cached;
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) cached = blobStore();
  else if (process.env.LOCAL_STORE_DIR) cached = fsStore(process.env.LOCAL_STORE_DIR);
  else throw new Error('Brak magazynu danych (BLOB_READ_WRITE_TOKEN).');
  return cached;
}

module.exports = { getStore };
