import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { seedData, hashPassword } from './seed.js';

const __filename = import.meta.url ? fileURLToPath(import.meta.url) : path.join(process.cwd(), 'db', 'database.js');
const __dirname = path.dirname(__filename);
const projectRoot = path.dirname(__dirname);

function loadLocalEnv() {
  const envFile = path.join(projectRoot, '.env');
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || match[1].startsWith('#') || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

loadLocalEnv();

const SUPABASE_TABLES = {
  services: 'services',
  destinations: 'destinations'
};

class Database {
  constructor() {
    this.file = path.join(process.env.VERCEL ? '/tmp' : __dirname, 'om_tours_data.json');
    this.tables = seedData();
    if (fs.existsSync(this.file)) {
      try { this.tables = { ...this.tables, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) }; }
      catch (error) { console.warn('Could not load OM Tours data:', error.message); }
    }
  }

  isSupabaseEnabled() {
    const values = [process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, process.env.SUPABASE_SERVICE_ROLE_KEY];
    if (values.some(Boolean) && !values.every(Boolean)) {
      throw new Error('Supabase configuration is incomplete. Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.');
    }
    return values.every(Boolean);
  }

  async rest(table, { method = 'GET', query = '', body, prefer = 'return=representation' } = {}) {
    const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${table}${query ? `?${query}` : ''}`;
    const response = await fetch(url, {
      method,
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: prefer
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Supabase ${method} ${table} failed (${response.status}): ${text.slice(0, 400)}`);
    return text ? JSON.parse(text) : null;
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.tables, null, 2));
  }

  id(prefix) { return `${prefix}-${crypto.randomBytes(5).toString('hex')}`.toUpperCase(); }
  now() { return new Date().toISOString(); }

  async getSettings() {
    if (this.isSupabaseEnabled()) return (await this.rest('website_settings', { query: 'id=eq.main&select=*&limit=1' }))[0] || {};
    return this.tables.website_settings[0] || {};
  }
  async updateSettings(updates) {
    if (this.isSupabaseEnabled()) {
      const current = await this.getSettings();
      const rows = await this.rest('website_settings', { method: 'POST', query: 'on_conflict=id', body: { ...current, ...updates, id: 'main' }, prefer: 'resolution=merge-duplicates,return=representation' });
      return rows[0] || {};
    }
    this.tables.website_settings[0] = { ...this.tables.website_settings[0], ...updates };
    this.save();
    return this.tables.website_settings[0];
  }

  async getCategories() {
    if (this.isSupabaseEnabled()) return this.rest('vehicle_categories', { query: 'select=*&order=sort_order.asc' });
    return this.tables.vehicle_categories;
  }
  async replaceCategories(categories) {
    if (this.isSupabaseEnabled()) {
      if (!categories.length) return this.getCategories();
      return this.rest('vehicle_categories', { method: 'POST', query: 'on_conflict=id', body: categories, prefer: 'resolution=merge-duplicates,return=representation' });
    }
    this.tables.vehicle_categories = categories;
    this.save();
    return categories;
  }

  async getVehicles() {
    if (this.isSupabaseEnabled()) {
      const [vehicles, categories, pricing] = await Promise.all([
        this.rest('vehicles', { query: 'select=*&order=sort_order.asc' }),
        this.getCategories(),
        this.getPricing()
      ]);
      return vehicles.map(vehicle => ({
        ...vehicle,
        category: categories.find(category => category.id === vehicle.category_id) || null,
        pricing: pricing.find(rule => rule.vehicle_id === vehicle.id) || null
      }));
    }
    return this.tables.vehicles.map(vehicle => ({
      ...vehicle,
      category: this.tables.vehicle_categories.find(category => category.id === vehicle.category_id) || null,
      pricing: this.tables.pricing_rules.find(rule => rule.vehicle_id === vehicle.id) || null
    }));
  }
  async getVehicle(id) { return (await this.getVehicles()).find(vehicle => vehicle.id === id) || null; }
  async createVehicle(data) {
    const vehicle = { category_id: data.category_id || null, name: data.name, description: data.description || '', capacity: Number(data.capacity) || 0, luggage_capacity: Number(data.luggage_capacity) || 0, ac: Boolean(data.ac), images: Array.isArray(data.images) ? data.images : [], available: data.available !== false, featured: Boolean(data.featured), sort_order: Number(data.sort_order) || 0, specs: Array.isArray(data.specs) ? data.specs : [] };
    if (this.isSupabaseEnabled()) {
      const rows = await this.rest('vehicles', { method: 'POST', body: vehicle });
      return this.getVehicle(rows[0].id);
    }
    Object.assign(vehicle, { id: this.id('vehicle'), created_at: this.now() });
    this.tables.vehicles.push(vehicle);
    this.save();
    return this.getVehicle(vehicle.id);
  }
  async updateVehicle(id, updates) {
    if (this.isSupabaseEnabled()) {
      const rows = await this.rest('vehicles', { method: 'PATCH', query: `id=eq.${encodeURIComponent(id)}`, body: { ...updates, updated_at: this.now() } });
      return rows?.length ? this.getVehicle(id) : null;
    }
    const index = this.tables.vehicles.findIndex(vehicle => vehicle.id === id);
    if (index < 0) return null;
    this.tables.vehicles[index] = { ...this.tables.vehicles[index], ...updates };
    this.save();
    return this.getVehicle(id);
  }
  async deleteVehicle(id) {
    if (this.isSupabaseEnabled()) {
      await this.rest('vehicles', { method: 'DELETE', query: `id=eq.${encodeURIComponent(id)}`, prefer: 'return=minimal' });
      return true;
    }
    this.tables.vehicles = this.tables.vehicles.filter(vehicle => vehicle.id !== id);
    this.tables.pricing_rules = this.tables.pricing_rules.filter(rule => rule.vehicle_id !== id);
    this.save();
    return true;
  }

  async getPricing() {
    if (this.isSupabaseEnabled()) return this.rest('pricing_rules', { query: 'select=*' });
    return this.tables.pricing_rules;
  }
  async updatePricing(vehicleId, updates) {
    if (this.isSupabaseEnabled()) {
      const rows = await this.rest('pricing_rules', { method: 'POST', query: 'on_conflict=vehicle_id', body: { ...updates, vehicle_id: vehicleId }, prefer: 'resolution=merge-duplicates,return=representation' });
      return rows[0] || null;
    }
    let rule = this.tables.pricing_rules.find(item => item.vehicle_id === vehicleId);
    if (!rule) { rule = { id: this.id('pricing'), vehicle_id: vehicleId }; this.tables.pricing_rules.push(rule); }
    Object.assign(rule, updates);
    this.save();
    return rule;
  }

  async createBooking(data) {
    const vehicle = data.vehicle_id ? await this.getVehicle(data.vehicle_id) : null;
    const booking = { id: this.id('OM'), customer_name: data.customer_name, mobile_number: data.mobile_number, pickup_location: data.pickup_location, destination: data.destination, travel_date: data.travel_date, return_date: data.return_date || null, pickup_time: data.pickup_time || '', passengers: Number(data.passengers) || 1, vehicle_id: data.vehicle_id || null, vehicle_name: vehicle?.name || data.vehicle_name || '', trip_type: data.trip_type || 'Custom Tour', requirements: data.requirements || '', status: 'PENDING', admin_notes: '' };
    if (this.isSupabaseEnabled()) return (await this.rest('bookings', { method: 'POST', body: booking }))[0];
    Object.assign(booking, { created_at: this.now() });
    this.tables.bookings.unshift(booking);
    this.save();
    return booking;
  }
  async getBookings() {
    if (this.isSupabaseEnabled()) return this.rest('bookings', { query: 'select=*&order=created_at.desc' });
    return [...this.tables.bookings];
  }
  async updateBooking(id, updates) {
    if (this.isSupabaseEnabled()) {
      const rows = await this.rest('bookings', { method: 'PATCH', query: `id=eq.${encodeURIComponent(id)}`, body: updates });
      return rows?.[0] || null;
    }
    const index = this.tables.bookings.findIndex(item => item.id === id);
    if (index < 0) return null;
    this.tables.bookings[index] = { ...this.tables.bookings[index], ...updates };
    this.save();
    return this.tables.bookings[index];
  }

  async createReview(data) {
    const review = { customer_name: data.customer_name, rating: Math.max(1, Math.min(5, Number(data.rating) || 5)), description: data.description, vehicle_id: data.vehicle_id || null, service_id: data.service_id || null, status: 'PENDING', featured: false };
    if (this.isSupabaseEnabled()) return (await this.rest('reviews', { method: 'POST', body: review }))[0];
    Object.assign(review, { id: this.id('review'), created_at: this.now() });
    this.tables.reviews.unshift(review);
    this.save();
    return review;
  }
  async getReviews(includePending = false) {
    if (this.isSupabaseEnabled()) return this.rest('reviews', { query: `select=*&${includePending ? '' : 'status=eq.APPROVED&'}order=created_at.desc` });
    return this.tables.reviews.filter(review => includePending || review.status === 'APPROVED');
  }
  async updateReview(id, updates) {
    if (this.isSupabaseEnabled()) {
      const rows = await this.rest('reviews', { method: 'PATCH', query: `id=eq.${encodeURIComponent(id)}`, body: updates });
      return rows?.[0] || null;
    }
    const index = this.tables.reviews.findIndex(review => review.id === id);
    if (index < 0) return null;
    this.tables.reviews[index] = { ...this.tables.reviews[index], ...updates };
    this.save();
    return this.tables.reviews[index];
  }
  async deleteReview(id) {
    if (this.isSupabaseEnabled()) return this.rest('reviews', { method: 'DELETE', query: `id=eq.${encodeURIComponent(id)}`, prefer: 'return=minimal' });
    this.tables.reviews = this.tables.reviews.filter(review => review.id !== id);
    this.save();
  }

  async login(email, password) {
    if (this.isSupabaseEnabled()) {
      const response = await fetch(`${process.env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: process.env.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (!response.ok) return null;
      const session = await response.json();
      const role = session.user?.app_metadata?.role;
      if (!['ADMIN', 'SUPER_ADMIN'].includes(role)) return null;
      return { supabase: true, access_token: session.access_token, user: { id: session.user.id, email: session.user.email, name: session.user.user_metadata?.name || session.user.email, role } };
    }
    const hash = hashPassword(password);
    return this.tables.admin_users.find(user => user.email.toLowerCase() === String(email).toLowerCase() && user.password_hash === hash && user.active) || null;
  }
  async verifyAdminToken(token) {
    if (!this.isSupabaseEnabled()) return null;
    const response = await fetch(`${process.env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` }
    });
    if (!response.ok) return null;
    const user = await response.json();
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.app_metadata?.role)) return null;
    return { id: user.id, name: user.user_metadata?.name || user.email, email: user.email, role: user.app_metadata.role };
  }

  async getMetrics() {
    if (this.isSupabaseEnabled()) {
      const [vehicles, bookings, reviews] = await Promise.all([
        this.rest('vehicles', { query: 'select=id,available' }),
        this.getBookings(),
        this.getReviews(true)
      ]);
      return { total_vehicles: vehicles.length, active_vehicles: vehicles.filter(vehicle => vehicle.available).length, total_enquiries: bookings.length, pending_bookings: bookings.filter(item => item.status === 'PENDING').length, confirmed_bookings: bookings.filter(item => item.status === 'CONFIRMED').length, total_reviews: reviews.length, pending_reviews: reviews.filter(review => review.status === 'PENDING').length, recent_enquiries: bookings.slice(0, 5) };
    }
    return { total_vehicles: this.tables.vehicles.length, active_vehicles: this.tables.vehicles.filter(vehicle => vehicle.available).length, total_enquiries: this.tables.bookings.length, pending_bookings: this.tables.bookings.filter(item => item.status === 'PENDING').length, confirmed_bookings: this.tables.bookings.filter(item => item.status === 'CONFIRMED').length, total_reviews: this.tables.reviews.length, pending_reviews: this.tables.reviews.filter(review => review.status === 'PENDING').length, recent_enquiries: this.tables.bookings.slice(0, 5) };
  }

  async replaceCollection(name, value) {
    if (!Object.prototype.hasOwnProperty.call(this.tables, name)) return null;
    if (this.isSupabaseEnabled()) {
      const table = SUPABASE_TABLES[name];
      if (!table) throw new Error(`Supabase collection is not supported: ${name}`);
      if (!value.length) return this.getCollection(name);
      return this.rest(table, { method: 'POST', query: 'on_conflict=id', body: value, prefer: 'resolution=merge-duplicates,return=representation' });
    }
    this.tables[name] = value;
    this.save();
    return this.tables[name];
  }
  async getCollection(name) {
    if (this.isSupabaseEnabled()) {
      const table = SUPABASE_TABLES[name];
      if (!table) throw new Error(`Supabase collection is not supported: ${name}`);
      return this.rest(table, { query: 'select=*&order=sort_order.asc' });
    }
    return this.tables[name] || [];
  }
}

export const db = new Database();
