import { renderAdminDashboard, bindAdminPage } from './components/adminDashboard.js?v=9';

const app = document.querySelector('#app');
const state = { settings: {}, vehicles: [], categories: [], services: [], destinations: [], reviews: [] };

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[char]);
}

function optimizedImageUrl(source, width) {
  if (!source) return '';
  try {
    const url = new URL(source, location.href);
    if (url.hostname !== 'images.unsplash.com') return source;
    url.searchParams.set('auto', 'format');
    url.searchParams.set('fit', 'crop');
    url.searchParams.set('w', String(width));
    url.searchParams.set('q', '75');
    return url.toString();
  } catch {
    return source;
  }
}

function formatPhone(phone) {
  return phone.replace(/[^\d+]/g, '');
}

function vehicleCard(vehicle) {
  const pricing = vehicle.pricing;
  return `<article class="fleet-card om-vehicle-card">
    <a href="#vehicle/${encodeURIComponent(vehicle.id)}"><img src="${escapeHtml(optimizedImageUrl(vehicle.images?.[0], 640))}" alt="${escapeHtml(vehicle.name)}" loading="lazy"></a>
    <div class="fleet-info">
      <span class="vehicle-category">${escapeHtml(vehicle.category?.name || 'Vehicle')}</span>
      <h3><a href="#vehicle/${encodeURIComponent(vehicle.id)}">${escapeHtml(vehicle.name)}</a></h3>
      <div class="vehicle-specs"><span>${vehicle.capacity} seats</span><span>${vehicle.luggage_capacity || 0} luggage</span><span>${vehicle.ac ? 'AC' : 'Non-AC'}</span></div>
      ${pricing?.per_km ? `<p class="price">₹${Number(pricing.per_km).toLocaleString('en-IN')} / km</p>` : '<p class="price">Fare on request</p>'}
      <div class="vehicle-actions"><a class="btn btn-light" href="#vehicle/${encodeURIComponent(vehicle.id)}">View details</a><button class="btn btn-primary" data-book="${escapeHtml(vehicle.id)}">Book now</button></div>
    </div>
  </article>`;
}

async function loadPublicData() {
  const [settings, vehicles, categories, services, destinations, reviews] = await Promise.all([
    api('/settings'), api('/vehicles'), api('/categories'), api('/services'), api('/destinations'), api('/reviews')
  ]);
  Object.assign(state, { settings: settings.data, vehicles: vehicles.data, categories: categories.data, services: services.data, destinations: destinations.data, reviews: reviews.data });
  const heroImage = optimizedImageUrl(state.settings.hero_images?.[0], 1280);
  if (heroImage) {
    const preload = document.createElement('link');
    preload.rel = 'preload';
    preload.as = 'image';
    preload.href = heroImage;
    preload.fetchPriority = 'high';
    document.head.append(preload);
  }
  document.title = `${state.settings.seo_title || 'OM Tours & Travels'}`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.content = state.settings.seo_description || '';
}

function brand() {
  return `<a href="#home" class="brand"><span class="brand-mark">ॐ</span><span><strong>${escapeHtml(state.settings.website_name || 'OM TOURS')}</strong><small>&amp; TRAVELS</small></span></a>`;
}

function publicShell(content) {
  const s = state.settings;
  return `<div class="public-view">
    ${s.announcement ? `<div class="announcement">${escapeHtml(s.announcement)}</div>` : ''}
    <div class="topbar"><div class="container"><span>Serving Chhatrapati Sambhajinagar &amp; Maharashtra</span><span class="topbar-contact"><a href="tel:+919067159983">Mobile: 9067159983</a><a href="https://wa.me/919067159983" target="_blank" rel="noopener">WhatsApp: 9067159983</a></span></div></div>
    <header class="nav"><div class="container nav-inner">${brand()}<nav class="nav-links" id="nav-links"><a href="#home">Home</a><a href="#fleet">Vehicles</a><a href="#services">Services</a><a href="#about">About</a><a href="#reviews">Reviews</a><a href="#contact">Contact</a></nav><div class="nav-cta"><a class="btn btn-light" href="tel:+919067159983">Call 9067159983</a><button class="btn btn-primary" data-book>Plan journey</button><button class="menu" id="menu-button" aria-label="Open menu">☰</button></div></div></header>
    <main>${content}</main>
    <footer class="footer"><div class="container"><div class="footer-grid"><div>${brand()}<p>Comfortable journeys, thoughtfully arranged.</p></div><div><h4>Explore</h4><p><a href="#fleet">Our fleet</a></p><p><a href="#services">Services</a></p></div><div><h4>Company</h4><p><a href="#about">About us</a></p><p><a href="#contact">Contact</a></p></div><div><h4>Contact</h4><p><a href="tel:+919067159983">9067159983</a></p><p><a href="mailto:${escapeHtml(s.email || '')}">${escapeHtml(s.email || '')}</a></p></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} ${escapeHtml(s.website_name || 'OM Tours & Travels')}</span><span><a href="#admin">Admin</a></span></div></div></footer>
    ${bookingModal()}
    <div class="float-actions"><a class="wa" href="https://wa.me/919067159983?text=${encodeURIComponent('Hello OM Tours & Travels, I would like to enquire about a journey.')}" target="_blank" rel="noopener noreferrer" aria-label="Chat with OM Tours & Travels on WhatsApp" title="Chat on WhatsApp"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a12.7 12.7 0 0 0-10.9 19.2L3.5 29l7-1.8A12.9 12.9 0 1 0 16 3Zm0 23.4a10.5 10.5 0 0 1-5.3-1.4l-.4-.2-4.1 1.1 1.1-4-.3-.4A10.4 10.4 0 1 1 16 26.4Zm5.7-7.8c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.6 8.6 0 0 1-2.5-1.5 9.3 9.3 0 0 1-1.7-2.1c-.2-.3 0-.5.2-.7l.5-.6.3-.5c.1-.2 0-.4 0-.6s-.7-1.7-1-2.3-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.8 3.8 0 0 0-1.2 2.8 6.6 6.6 0 0 0 1.4 3.5 15 15 0 0 0 5.7 5c.8.4 1.4.6 1.9.8a4.6 4.6 0 0 0 2.1.1 3.4 3.4 0 0 0 2.2-1.6 2.7 2.7 0 0 0 .2-1.6c-.1-.2-.3-.3-.6-.4Z"/></svg></a><a class="call" href="tel:+919067159983" aria-label="Call OM Tours & Travels" title="Call OM Tours & Travels"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.2 11 11 0 0 0 3.4.5 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17.8 17.8 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11 11 0 0 0 .5 3.4 1 1 0 0 1-.2 1Z"/></svg></a></div><div class="toast" id="toast"></div>
  </div>`;
}

function homePage() {
  const s = state.settings;
  const featured = state.vehicles.filter(v => v.featured).slice(0, 4);
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return publicShell(`<section class="hero" style="${s.hero_images?.[0] ? `--hero-image:url('${escapeHtml(optimizedImageUrl(s.hero_images[0], 1280))}')` : ''}">
    <div class="container hero-grid"><div class="hero-copy-wrap"><div class="eyebrow">Thoughtful travel, beautifully arranged</div><h1>${escapeHtml(s.headline || 'Every Journey Deserves Comfort.')}</h1><p class="hero-copy">${escapeHtml(s.hero_subtitle || '')}</p><div class="hero-actions"><a class="btn btn-light" href="#fleet">Explore vehicles</a></div></div>
      <form class="quick-book" id="quick-book-form">
        <div class="quick-book-service" aria-label="Trip category"><button type="button" class="quick-service active" data-trip-category="Outstation">Outstation</button><button type="button" class="quick-service" data-trip-category="Local">Local</button></div>
        <input type="hidden" name="trip_type" id="quick-trip-type" value="One Way">
        <input type="hidden" name="trip_category" id="quick-trip-category" value="Outstation">
        <div class="quick-trip-toggle" aria-label="Journey type"><button type="button" class="quick-trip active" data-trip="One Way">One Way</button><button type="button" class="quick-trip" data-trip="Round Trip">Round Trip</button></div>
        <label><span>From</span><input name="pickup_location" required placeholder="Pickup city or address"></label>
        <label><span>To</span><input name="destination" required placeholder="Destination city or address"></label>
        <div class="quick-grid"><label><span>Travel date</span><input type="date" name="travel_date" min="${todayValue}" value="${todayValue}" required></label><label><span>Pickup time</span><input type="time" name="pickup_time" required></label></div>
        <label id="quick-return-wrap" class="quick-return"><span>Return date</span><input type="date" name="return_date" id="quick-return-date" min="${todayValue}"></label>
        <div class="quick-grid"><label><span>Passengers</span><input type="number" name="passengers" min="1" value="1" required></label><label><span>Mobile number</span><input type="tel" name="mobile_number" required placeholder="+91 98765 43210"></label></div>
        <label><span>Your name</span><input name="customer_name" required placeholder="Full name"></label>
        <label><span>Vehicle preference</span><select name="vehicle_id"><option value="">Help me choose</option>${state.vehicles.map(vehicle => `<option value="${vehicle.id}">${escapeHtml(vehicle.name)}</option>`).join('')}</select></label>
        <label><span>Additional requirements</span><textarea name="requirements" placeholder="Airport pickup, extra luggage, etc."></textarea></label>
        <button class="quick-submit" type="submit">Search &amp; Send Enquiry</button>
      </form>
    </div>
  </section>
  <section class="section" id="fleet"><div class="container"><div class="section-head"><div><div class="eyebrow">Our fleet</div><h2>Travel your way.</h2></div><p>Choose from buses, Tempo Travellers and cars managed in the live vehicle catalogue.</p></div><div class="fleet-grid">${featured.map(vehicleCard).join('')}</div></div></section>
  <section class="band"><div class="container band-grid"><div><div class="eyebrow">Why OM Tours</div><h2>More than a ride.<br>A better way to go.</h2><p>Every itinerary is handled personally, with comfort and clear communication.</p></div><div class="stats"><div class="stat"><strong>24/7</strong><span>Travel support</span></div><div class="stat"><strong>AC</strong><span>Comfort options</span></div><div class="stat"><strong>Local</strong><span>Destination expertise</span></div><div class="stat"><strong>Clear</strong><span>Admin-confirmed fares</span></div></div></div></section>
  <section class="section" id="services"><div class="container"><div class="section-head"><div><div class="eyebrow">Our services</div><h2>Here for every occasion.</h2></div></div><div class="service-grid">${state.services.filter(svc => svc.active).map(svc => `<article class="service"><h3>${escapeHtml(svc.name)}</h3><p>${escapeHtml(svc.description)}</p></article>`).join('')}</div></div></section>
  <section class="section" id="about"><div class="container about-grid"><div class="about-copy"><div class="eyebrow">A local name you can trust</div><h2>Good travel begins with good people.</h2><p>${escapeHtml(s.about || '')}</p></div><div class="about-image"><img src="${escapeHtml(optimizedImageUrl(s.hero_images?.[0], 900))}" alt="Comfortable travel" loading="lazy"></div></div></section>
  ${reviewsSection()}${contactSection()}`);
}

function fleetPage() {
  return publicShell(`<section class="section page-hero"><div class="container"><div class="eyebrow">Dynamic fleet</div><h1>Choose your vehicle.</h1><div class="fleet-toolbar"><input id="vehicle-search" type="search" placeholder="Search vehicles"><select id="vehicle-category"><option value="">All categories</option>${state.categories.map(category => `<option value="${category.id}">${escapeHtml(category.name)}</option>`).join('')}</select></div></div></section><section class="section"><div class="container"><div class="fleet-grid" id="fleet-results">${state.vehicles.filter(v => v.available).map(vehicleCard).join('')}</div></div></section>`);
}

function reviewsSection() {
  return `<section class="section" id="reviews"><div class="container"><div class="section-head"><div><div class="eyebrow">Customer reviews</div><h2>Journeys remembered.</h2></div></div><div class="reviews-grid">${state.reviews.map(review => `<article class="review-card"><div class="stars">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div><p>${escapeHtml(review.description)}</p><strong>${escapeHtml(review.customer_name)}</strong></article>`).join('') || '<p>Approved reviews will appear here.</p>'}</div><form class="form review-form" id="review-form"><label class="full">Your name<input name="customer_name" required></label><label class="full">Rating<select name="rating"><option value="5">5 - Excellent</option><option value="4">4 - Very good</option><option value="3">3 - Good</option><option value="2">2 - Fair</option><option value="1">1 - Poor</option></select></label><label class="full">Review<textarea name="description" required></textarea></label><button class="btn btn-primary full" type="submit">Submit for approval</button></form></div></section>`;
}

function contactSection() {
  const s = state.settings;
  return `<section class="section contact" id="contact"><div class="container contact-grid"><div><div class="eyebrow">Start a conversation</div><h2>Tell us about<br>your journey.</h2><p>Share a few details and the travel desk will confirm availability and a final fare.</p><div class="contact-details"><div><b>Mobile: <a href="tel:+919067159983">9067159983</a></b></div><div><b>WhatsApp: <a href="https://wa.me/919067159983" target="_blank" rel="noopener">9067159983</a></b></div><div><b>Email: <a href="mailto:${escapeHtml(s.email || '')}">${escapeHtml(s.email || '')}</a></b></div><div><b>${escapeHtml(s.address || '')}</b></div></div></div><iframe class="map" title="Business location" loading="lazy" src="https://maps.google.com/maps?q=${encodeURIComponent(s.map_query || s.address || '')}&t=&z=12&ie=UTF8&iwloc=&output=embed"></iframe></div></section>`;
}

function vehicleDetail(id) {
  const vehicle = state.vehicles.find(item => item.id === id);
  if (!vehicle) return publicShell(`<section class="section"><div class="container"><h1>Vehicle not found</h1><a class="btn btn-primary" href="#fleet">Back to vehicles</a></div></section>`);
  const similar = state.vehicles.filter(item => item.id !== vehicle.id && item.category_id === vehicle.category_id).slice(0, 3);
  return publicShell(`<section class="section vehicle-detail"><div class="container detail-grid"><div><div class="detail-gallery">${(vehicle.images?.length ? vehicle.images : ['']).map(image => image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(vehicle.name)}">` : '').join('')}</div></div><div><div class="eyebrow">${escapeHtml(vehicle.category?.name || 'Vehicle')}</div><h1>${escapeHtml(vehicle.name)}</h1><p>${escapeHtml(vehicle.description)}</p><div class="vehicle-specs"><span>${vehicle.capacity} seats</span><span>${vehicle.luggage_capacity || 0} luggage</span><span>${vehicle.ac ? 'AC' : 'Non-AC'}</span></div><ul>${vehicle.specs.map(spec => `<li>${escapeHtml(spec)}</li>`).join('')}</ul>${pricingSummary(vehicle)}<button class="btn btn-primary" data-book="${escapeHtml(vehicle.id)}">Send booking enquiry</button></div></div>${similar.length ? `<section class="section"><div class="section-head"><div><div class="eyebrow">Similar vehicles</div><h2>You may also like.</h2></div></div><div class="fleet-grid">${similar.map(vehicleCard).join('')}</div></section>` : ''}</div></section>`);
}

function pricingSummary(vehicle) {
  const pricing = vehicle.pricing;
  if (!pricing) return '<div class="pricing-summary"><strong>Fare on request</strong><p>Final fare is subject to route, availability and admin confirmation.</p></div>';
  return `<div class="pricing-summary"><strong>₹${Number(pricing.per_km || 0).toLocaleString('en-IN')} / km</strong><p>Minimum km: ${Number(pricing.minimum_km || 0)} · Driver allowance: ₹${Number(pricing.driver_allowance || 0)}</p><small>Final fare is subject to route, availability and admin confirmation.</small></div>`;
}

function bookingModal() {
  const vehicles = state.vehicles.map(vehicle => `<option value="${vehicle.id}">${escapeHtml(vehicle.name)}</option>`).join('');
  return `<div class="modal" id="booking"><div class="modal-card"><button class="close" data-close aria-label="Close">×</button><div class="eyebrow">Your next journey</div><h2>Booking enquiry</h2><form class="form" id="booking-form"><label>Customer name<input name="customer_name" required></label><label>Mobile number<input name="mobile_number" required></label><label class="full">Pickup location<input name="pickup_location" required></label><label class="full">Destination<input name="destination" required></label><label>Travel date<input type="date" name="travel_date" required></label><label>Return date<input type="date" name="return_date"></label><label>Pickup time<input type="time" name="pickup_time"></label><label>Passengers<input type="number" name="passengers" min="1" required></label><label class="full">Vehicle<select name="vehicle_id" id="booking-vehicle"><option value="">Help me choose</option>${vehicles}</select></label><label class="full">Trip type<select name="trip_type"><option>One Way</option><option>Round Trip</option><option>Local</option><option>Outstation</option><option>Custom Tour</option></select></label><label class="full">Additional requirements<textarea name="requirements"></textarea></label><button class="btn btn-primary full" type="submit">Submit enquiry</button></form></div></div>`;
}

async function render() {
  if (location.hash === '#admin') {
    document.body.className = 'admin-page';
    app.innerHTML = `<div class="admin-shell">${await renderAdminDashboard(api)}</div>`;
  } else {
    document.body.className = '';
    const hash = location.hash || '#home';
    if (hash.startsWith('#vehicle/')) app.innerHTML = vehicleDetail(decodeURIComponent(hash.split('/')[1]));
    else if (hash === '#fleet') app.innerHTML = fleetPage();
    else app.innerHTML = homePage();
  }
  bindEvents();
  if (location.hash === '#admin') bindAdminPage(api);
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  if (!toast) return;
  toast.textContent = message; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 3500);
}

function bindEvents() {
  document.querySelectorAll('.quick-service').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.quick-service').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelector('#quick-trip-category').value = button.dataset.tripCategory;
  }));
  document.querySelectorAll('.quick-trip').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.quick-trip').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelector('#quick-trip-type').value = button.dataset.trip;
    const returnWrap = document.querySelector('#quick-return-wrap');
    const returnDate = document.querySelector('#quick-return-date');
    if (button.dataset.trip === 'Round Trip') {
      returnWrap?.classList.add('visible');
    } else {
      returnWrap?.classList.remove('visible');
      if (returnDate) returnDate.value = '';
    }
  }));

  document.querySelector('#quick-book-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const category = data.trip_category;
    data.trip_type = category === 'Local' ? 'Local' : data.trip_type;
    try {
      const result = await api('/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const s = state.settings;
      const message = `Hello OM Tours, I submitted enquiry ${result.data.id}. Name: ${data.customer_name}, Mobile: ${data.mobile_number}, From: ${data.pickup_location}, To: ${data.destination}, Date: ${data.travel_date}, Return: ${data.return_date || 'N/A'}, Time: ${data.pickup_time || 'N/A'}, Trip: ${data.trip_type}, Passengers: ${data.passengers}.`;
      showToast(`Enquiry saved: ${result.data.id}`);
      event.currentTarget.reset();
      window.open(`https://wa.me/${s.whatsapp || ''}?text=${encodeURIComponent(message)}`, '_blank');
    } catch (error) { showToast(error.message); }
  });

  document.querySelectorAll('[data-book]').forEach(button => button.addEventListener('click', () => {
    const modal = document.querySelector('#booking');
    if (!modal) return;
    modal.classList.add('open');
    if (button.dataset.book) document.querySelector('#booking-vehicle').value = button.dataset.book;
  }));
  document.querySelector('[data-close]')?.addEventListener('click', () => document.querySelector('#booking')?.classList.remove('open'));
  document.querySelector('#booking')?.addEventListener('click', event => { if (event.target.id === 'booking') event.currentTarget.classList.remove('open'); });
  document.querySelector('#menu-button')?.addEventListener('click', () => document.querySelector('#nav-links')?.classList.toggle('open'));

  const bookingForm = document.querySelector('#booking-form');
  if (bookingForm) bookingForm.onsubmit = async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(bookingForm));
    try {
      const result = await api('/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const s = state.settings;
      const message = `Hello OM Tours, I have submitted enquiry ${result.data.id}. Name: ${data.customer_name}, Mobile: ${data.mobile_number}, Pickup: ${data.pickup_location}, Destination: ${data.destination}, Date: ${data.travel_date}, Trip: ${data.trip_type}, Passengers: ${data.passengers}.`;
      document.querySelector('#booking')?.classList.remove('open');
      bookingForm.reset();
      showToast(`Enquiry saved: ${result.data.id}`);
      window.open(`https://wa.me/${s.whatsapp || ''}?text=${encodeURIComponent(message)}`, '_blank');
    } catch (error) { showToast(error.message); }
  };

  document.querySelector('#review-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const result = await api('/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
      event.currentTarget.reset(); showToast(result.message);
    } catch (error) { showToast(error.message); }
  });

  const search = document.querySelector('#vehicle-search');
  const category = document.querySelector('#vehicle-category');
  const filterVehicles = () => {
    const needle = (search?.value || '').toLowerCase();
    const categoryId = category?.value || '';
    const matched = state.vehicles.filter(vehicle => (!categoryId || vehicle.category_id === categoryId) && `${vehicle.name} ${vehicle.description}`.toLowerCase().includes(needle));
    document.querySelector('#fleet-results').innerHTML = matched.map(vehicleCard).join('') || '<p>No vehicles match this search.</p>';
  };
  search?.addEventListener('input', filterVehicles);
  category?.addEventListener('change', filterVehicles);
}

loadPublicData().then(render).catch(error => {
  app.innerHTML = `<main class="section"><div class="container"><h1>Unable to load website data</h1><p>${escapeHtml(error.message)}</p></div></main>`;
});
window.addEventListener('hashchange', render);
