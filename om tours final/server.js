import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'url';
import { db } from './db/database.js';

const __filename = import.meta.url ? fileURLToPath(import.meta.url) : path.join(process.cwd(), 'server.js');
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 8000;
const HOST = process.env.HOST || '0.0.0.0';
const sessions = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.xml': 'application/xml',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain'
};

function sendJSON(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1_048_576) reject(new Error('Request too large')); });
    req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); } });
  });
}

async function requireAdmin(req, res) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (db.isSupabaseEnabled()) {
    const user = token ? await db.verifyAdminToken(token) : null;
    if (!user) { sendJSON(res, 401, { success: false, error: 'Admin authentication required.' }); return null; }
    return user;
  }
  const session = token ? sessions.get(token) : null;
  if (!session) { sendJSON(res, 401, { success: false, error: 'Admin authentication required.' }); return null; }
  return session;
}

function parseQuery(req) {
  return Object.fromEntries(new URLSearchParams((req.url || '').split('?')[1] || '').entries());
}

async function router(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  let url = (req.url || '/').split('?')[0];
  if (url.length > 1) url = url.replace(/\/$/, '');

  try {
    if (req.method === 'GET' && url === '/api/health') return sendJSON(res, 200, { success: true, status: 'ok', service: 'OM Tours API' });
    if (req.method === 'GET' && url === '/api/settings') return sendJSON(res, 200, { success: true, data: await db.getSettings() });
    if (req.method === 'GET' && url === '/api/categories') return sendJSON(res, 200, { success: true, data: await db.getCategories() });
    if (req.method === 'GET' && url === '/api/services') return sendJSON(res, 200, { success: true, data: await db.getCollection('services') });
    if (req.method === 'GET' && url === '/api/destinations') return sendJSON(res, 200, { success: true, data: await db.getCollection('destinations') });

    if (req.method === 'GET' && url === '/api/vehicles') {
      const query = parseQuery(req);
      let vehicles = (await db.getVehicles()).filter(vehicle => vehicle.available);
      if (query.category) vehicles = vehicles.filter(vehicle => vehicle.category_id === query.category);
      if (query.featured === 'true') vehicles = vehicles.filter(vehicle => vehicle.featured);
      if (query.query) {
        const needle = query.query.toLowerCase();
        vehicles = vehicles.filter(vehicle => `${vehicle.name} ${vehicle.description} ${vehicle.category?.name || ''}`.toLowerCase().includes(needle));
      }
      return sendJSON(res, 200, { success: true, data: vehicles, total: vehicles.length });
    }
    const vehicleMatch = url.match(/^\/api\/vehicles\/([^/]+)$/);
    if (vehicleMatch && req.method === 'GET') {
      const vehicle = await db.getVehicle(decodeURIComponent(vehicleMatch[1]));
      return vehicle ? sendJSON(res, 200, { success: true, data: vehicle }) : sendJSON(res, 404, { success: false, error: 'Vehicle not found.' });
    }

    if (req.method === 'POST' && url === '/api/bookings') {
      const body = await parseBody(req);
      if (!body.customer_name || !body.mobile_number || !body.pickup_location || !body.destination || !body.travel_date) {
        return sendJSON(res, 400, { success: false, error: 'Name, mobile, pickup, destination and travel date are required.' });
      }
      const booking = await db.createBooking(body);
      return sendJSON(res, 201, { success: true, data: booking });
    }
    if (req.method === 'GET' && url === '/api/reviews') return sendJSON(res, 200, { success: true, data: await db.getReviews(false) });
    if (req.method === 'POST' && url === '/api/reviews') {
      const body = await parseBody(req);
      if (!body.customer_name || !body.description || !body.rating) return sendJSON(res, 400, { success: false, error: 'Name, rating and review description are required.' });
      const review = await db.createReview(body);
      return sendJSON(res, 201, { success: true, data: review, message: 'Thank you. Your review will appear after admin approval.' });
    }

    if (req.method === 'POST' && url === '/api/auth/login') {
      const body = await parseBody(req);
      const result = await db.login(body.email, body.password);
      if (!result) return sendJSON(res, 401, { success: false, error: 'Invalid admin credentials or role.' });
      if (result.supabase) return sendJSON(res, 200, { success: true, token: result.access_token, user: result.user });
      const user = result;
      const token = crypto.randomBytes(32).toString('hex');
      const { password_hash, ...safeUser } = user;
      sessions.set(token, safeUser);
      return sendJSON(res, 200, { success: true, token, user: safeUser });
    }

    if (url.startsWith('/api/admin')) {
      const admin = await requireAdmin(req, res);
      if (!admin) return;

      if (req.method === 'GET' && url === '/api/admin/metrics') return sendJSON(res, 200, { success: true, data: await db.getMetrics() });
      if (req.method === 'GET' && url === '/api/admin/vehicles') return sendJSON(res, 200, { success: true, data: await db.getVehicles() });
      if (req.method === 'POST' && url === '/api/admin/vehicles') {
        const body = await parseBody(req);
        const { pricing, per_km, ...vehicleData } = body;
        const vehicle = await db.createVehicle(vehicleData);
        const pricingRule = pricing || (per_km === undefined ? null : { per_km });
        if (pricingRule) await db.updatePricing(vehicle.id, pricingRule);
        return sendJSON(res, 201, { success: true, data: await db.getVehicle(vehicle.id) });
      }
      const adminVehicle = url.match(/^\/api\/admin\/vehicles\/([^/]+)$/);
      if (adminVehicle) {
        const id = decodeURIComponent(adminVehicle[1]);
        if (req.method === 'PUT') {
          const body = await parseBody(req);
          const { pricing, per_km, ...vehicleData } = body;
          const vehicle = await db.updateVehicle(id, vehicleData);
          if (!vehicle) return sendJSON(res, 404, { success: false, error: 'Vehicle not found.' });
          const pricingRule = pricing || (per_km === undefined ? null : { per_km });
          if (pricingRule) await db.updatePricing(id, pricingRule);
          return sendJSON(res, 200, { success: true, data: await db.getVehicle(id) });
        }
        if (req.method === 'DELETE') { await db.deleteVehicle(id); return sendJSON(res, 200, { success: true }); }
      }

      if (req.method === 'GET' && url === '/api/admin/pricing') return sendJSON(res, 200, { success: true, data: await db.getPricing() });
      const pricingMatch = url.match(/^\/api\/admin\/pricing\/([^/]+)$/);
      if (pricingMatch && req.method === 'PUT') return sendJSON(res, 200, { success: true, data: await db.updatePricing(decodeURIComponent(pricingMatch[1]), await parseBody(req)) });

      if (req.method === 'GET' && url === '/api/admin/bookings') return sendJSON(res, 200, { success: true, data: await db.getBookings() });
      const bookingMatch = url.match(/^\/api\/admin\/bookings\/([^/]+)$/);
      if (bookingMatch && req.method === 'PUT') return sendJSON(res, 200, { success: true, data: await db.updateBooking(decodeURIComponent(bookingMatch[1]), await parseBody(req)) });

      if (req.method === 'GET' && url === '/api/admin/reviews') return sendJSON(res, 200, { success: true, data: await db.getReviews(true) });
      const reviewMatch = url.match(/^\/api\/admin\/reviews\/([^/]+)$/);
      if (reviewMatch) {
        const id = decodeURIComponent(reviewMatch[1]);
        if (req.method === 'PUT') return sendJSON(res, 200, { success: true, data: await db.updateReview(id, await parseBody(req)) });
        if (req.method === 'DELETE') { await db.deleteReview(id); return sendJSON(res, 200, { success: true }); }
      }

      if (req.method === 'PUT' && url === '/api/admin/settings') return sendJSON(res, 200, { success: true, data: await db.updateSettings(await parseBody(req)) });
      if (req.method === 'PUT' && url === '/api/admin/services') return sendJSON(res, 200, { success: true, data: await db.replaceCollection('services', await parseBody(req)) });
      if (req.method === 'PUT' && url === '/api/admin/destinations') return sendJSON(res, 200, { success: true, data: await db.replaceCollection('destinations', await parseBody(req)) });
      if (req.method === 'PUT' && url === '/api/admin/categories') return sendJSON(res, 200, { success: true, data: await db.replaceCategories(await parseBody(req)) });
    }

    if (!url.startsWith('/api/')) {
      const relative = url === '/' ? 'index.html' : url.replace(/^\/+/, '');
      const filePath = path.resolve(__dirname, relative);
      if (!filePath.startsWith(__dirname)) { res.writeHead(403); return res.end('Forbidden'); }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const content = fs.readFileSync(filePath);
        const extension = path.extname(filePath).toLowerCase();
        const versionedAsset = /(?:\?|&)v=[^&]+/.test(req.url || '') && ['.css', '.js'].includes(extension);
        const compressible = ['.html', '.css', '.js', '.json', '.svg', '.xml', '.txt'].includes(extension);
        const compressed = compressible && content.length >= 1024 && req.headers['accept-encoding']?.includes('gzip');
        const body = compressed ? gzipSync(content) : content;
        const headers = {
          'Content-Type': MIME[extension] || 'application/octet-stream',
          'Cache-Control': extension === '.html' ? 'no-cache' : versionedAsset ? 'public, max-age=31536000, immutable' : 'public, max-age=86400',
          'Vary': 'Accept-Encoding',
          'Content-Length': body.length
        };
        if (compressed) headers['Content-Encoding'] = 'gzip';
        res.writeHead(200, headers);
        return res.end(body);
      }
      const html = fs.readFileSync(path.join(__dirname, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(html);
    }

    return sendJSON(res, 404, { success: false, error: `Not found: ${req.method} ${url}` });
  } catch (error) {
    console.error(error);
    return sendJSON(res, 500, { success: false, error: 'Internal server error.' });
  }
}

export { router, router as handleRequest };

if (process.argv[1] === __filename) {
  const server = http.createServer(router);
  server.listen(PORT, HOST, () => console.log(`OM Tours & Travels running at http://${HOST}:${PORT}`));
}
