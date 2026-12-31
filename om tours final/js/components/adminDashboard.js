export async function renderAdminDashboard(api) {
  if (!localStorage.getItem('om_admin_token')) {
    return `<main class="admin-login"><form id="admin-login-form"><div class="eyebrow">Secure administration</div><h1>OM Tours admin</h1><label>Email<input type="email" name="email" value="admin@omtours.in" required></label><label>Password<input type="password" name="password" value="admin123" required></label><button class="btn btn-primary" type="submit">Sign in</button><p id="admin-login-error"></p></form></main>`;
  }

  const token = localStorage.getItem('om_admin_token');
  async function adminApi(path, options = {}) {
    options.headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) };
    return api(path, options);
  }

  let dashboardData;
  try {
    dashboardData = await Promise.all([
      adminApi('/admin/metrics'), adminApi('/admin/vehicles'), adminApi('/admin/bookings'), adminApi('/admin/reviews'),
      adminApi('/admin/pricing'), api('/settings'), api('/categories'), api('/services'), api('/destinations')
    ]);
  } catch (error) {
    if (error.message !== 'Admin authentication required.') throw error;
    localStorage.removeItem('om_admin_token');
    return renderAdminDashboard(api);
  }
  const [metrics, vehicles, bookings, reviews, pricing, settings, categories, services, destinations] = dashboardData;

  const shell = document.createElement('div');
  shell.className = 'admin-console';
  shell.innerHTML = `
    <aside class="admin-sidebar"><div class="admin-brand"><span class="brand-mark">ॐ</span><span><strong>OM TOURS</strong><small>ADMIN CMS</small></span></div><nav><button class="admin-nav active" data-admin-tab="overview">Overview</button><button class="admin-nav" data-admin-tab="vehicles">Vehicles</button><button class="admin-nav" data-admin-tab="pricing">Pricing</button><button class="admin-nav" data-admin-tab="bookings">Enquiries</button><button class="admin-nav" data-admin-tab="reviews">Reviews</button><button class="admin-nav" data-admin-tab="cms">Website CMS</button></nav><a href="#home" class="btn btn-light">View website</a></aside>
    <main class="admin-main"><header class="admin-header"><div><div class="eyebrow">Operations console</div><h1>Good morning, Admin.</h1></header>
      <section class="admin-tab active" id="tab-overview"><div class="metric-grid">${metricCards(metrics.data)}</div><div class="admin-panel"><h2>Recent enquiries</h2>${bookingsTable(bookings.data)}</div></section>
      <section class="admin-tab" id="tab-vehicles"><div class="admin-panel"><div class="panel-head"><h2>Vehicle management</h2><button class="btn btn-primary" id="add-vehicle">Add vehicle</button></div><div id="vehicle-form-panel" class="vehicle-form-panel" hidden>${vehicleForm(categories.data)}</div></div><div class="admin-panel">${vehicleTable(vehicles.data)}</div></section>
      <section class="admin-tab" id="tab-pricing"><div class="admin-panel"><h2>Vehicle pricing</h2><div class="pricing-editor">${vehicles.data.map(vehicle => pricingCard(vehicle, pricing.data.find(rule => rule.vehicle_id === vehicle.id))).join('')}</div></div></section>
      <section class="admin-tab" id="tab-bookings"><div class="admin-panel panel-head"><h2>Booking enquiries</h2><button class="btn btn-primary" id="export-bookings">Export CSV</button></div><div class="admin-panel">${bookingsTable(bookings.data)}</div></section>
      <section class="admin-tab" id="tab-reviews"><div class="admin-panel"><h2>Review approval</h2>${reviewTable(reviews.data)}</div></section>
      <section class="admin-tab" id="tab-cms"><div class="admin-panel">${cmsForm(settings.data, services.data, destinations.data)}</div></section>
    </main>`;

  return shell.outerHTML;
}

function metricCards(m) {
  return [['Vehicles', m.total_vehicles], ['Active vehicles', m.active_vehicles], ['Enquiries', m.total_enquiries], ['Pending', m.pending_bookings], ['Confirmed', m.confirmed_bookings], ['Pending reviews', m.pending_reviews]]
    .map(([label, value]) => `<article class="metric-card"><span>${label}</span><strong>${value}</strong></article>`).join('');
}

function vehicleTable(items) {
  return `<div class="table-wrap"><table><thead><tr><th>Vehicle</th><th>Category</th><th>Seats</th><th>Per km</th><th>On website</th><th>Actions</th></tr></thead><tbody>${items.map(vehicle => `<tr><td><strong>${escapeAdmin(vehicle.name)}</strong></td><td>${escapeAdmin(vehicle.category?.name || '')}</td><td>${vehicle.capacity}</td><td>${vehicle.pricing?.per_km ? `₹${Number(vehicle.pricing.per_km).toLocaleString('en-IN')}` : 'Set fare'}</td><td>${vehicle.available ? 'Yes' : 'No'}</td><td><button class="table-btn" data-edit-vehicle="${vehicle.id}">Edit</button><a class="table-btn" href="https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(`${location.origin}/#vehicle/${vehicle.id}`)}" target="_blank" rel="noopener">QR</a><button class="table-btn danger" data-delete-vehicle="${vehicle.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
}

function vehicleForm(categories) {
  return `<form class="vehicle-editor" id="admin-vehicle-form">
    <input type="hidden" name="vehicle_id">
    <h3 id="vehicle-form-title">Add a vehicle</h3>
    <div class="vehicle-editor-grid">
      <label>Vehicle name<input name="name" required placeholder="e.g. 15 Seater Tempo Traveller"></label>
      <label>Vehicle category<select name="category_id" required>${categories.map(category => `<option value="${escapeAdmin(category.id)}">${escapeAdmin(category.name)}</option>`).join('')}</select></label>
      <label class="vehicle-photo-field">Photo URL <small>Paste a publicly accessible image URL.</small><input type="url" name="photo_url" placeholder="https://example.com/vehicle.jpg"><img id="vehicle-photo-preview" alt="Vehicle photo preview" hidden></label>
      <label>Price per km (₹)<input type="number" name="per_km" min="0" step="0.01" value="0" required></label>
      <label>Seating capacity<input type="number" name="capacity" min="1" step="1" required placeholder="e.g. 15"></label>
      <label>Luggage capacity<input type="number" name="luggage_capacity" min="0" step="1" value="0"></label>
      <label>Show on website<select name="available"><option value="true" selected>Yes — available</option><option value="false">No — hidden</option></select></label>
      <label>Air conditioning<select name="ac"><option value="true" selected>AC</option><option value="false">Non-AC</option></select></label>
      <label class="vehicle-description">Description<textarea name="description" rows="3" placeholder="Vehicle details for customers"></textarea></label>
    </div>
    <div class="vehicle-editor-actions"><button class="btn btn-primary" type="submit" id="save-vehicle-button">Save vehicle</button><button class="btn btn-light" type="button" id="cancel-vehicle-edit">Cancel</button><span id="vehicle-form-error" role="status"></span></div>
  </form>`;
}

function bookingsTable(items) {
  return `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Customer</th><th>Route</th><th>Date</th><th>Status</th><th>Notes</th><th>Actions</th></tr></thead><tbody>${items.map(item => `<tr><td>${escapeAdmin(item.id)}</td><td><strong>${escapeAdmin(item.customer_name)}</strong><br>${escapeAdmin(item.mobile_number)}</td><td>${escapeAdmin(item.pickup_location)} → ${escapeAdmin(item.destination)}</td><td>${escapeAdmin(item.travel_date)}</td><td><select data-booking-status="${item.id}"><option ${item.status === 'PENDING' ? 'selected' : ''}>PENDING</option><option ${item.status === 'CONTACTED' ? 'selected' : ''}>CONTACTED</option><option ${item.status === 'CONFIRMED' ? 'selected' : ''}>CONFIRMED</option><option ${item.status === 'CANCELLED' ? 'selected' : ''}>CANCELLED</option></select></td><td><input data-booking-note="${item.id}" value="${escapeAdmin(item.admin_notes || '')}"></td><td><button class="table-btn" data-save-booking="${item.id}">Save</button><a class="table-btn" href="https://wa.me/${String(item.mobile_number).replace(/\D/g, '')}" target="_blank">WhatsApp</a></td></tr>`).join('')}</tbody></table></div>`;
}

function reviewTable(items) {
  return `<div class="table-wrap"><table><thead><tr><th>Customer</th><th>Rating</th><th>Review</th><th>Status</th><th>Actions</th></tr></thead><tbody>${items.map(review => `<tr><td>${escapeAdmin(review.customer_name)}</td><td>${'★'.repeat(review.rating)}</td><td>${escapeAdmin(review.description)}</td><td>${review.status}</td><td><button class="table-btn" data-review-action="APPROVED" data-review-id="${review.id}">Approve</button><button class="table-btn" data-review-action="REJECTED" data-review-id="${review.id}">Reject</button><button class="table-btn danger" data-delete-review="${review.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
}

function pricingCard(vehicle, rule = {}) {
  const fields = [['per_km', 'Per km'], ['minimum_km', 'Minimum km'], ['driver_allowance', 'Driver allowance'], ['night_charges', 'Night charges'], ['toll_charges', 'Toll charges'], ['parking_charges', 'Parking charges'], ['permit_charges', 'Permit charges'], ['extra_hour_charges', 'Extra hour'], ['fixed_package_price', 'Fixed package'], ['advance_amount', 'Advance']];
  return `<form class="pricing-card" data-pricing-vehicle="${vehicle.id}"><h3>${escapeAdmin(vehicle.name)}</h3>${fields.map(([key, label]) => `<label>${label}<input type="number" name="${key}" value="${Number(rule[key] || 0)}" min="0"></label>`).join('')}<button class="btn btn-primary" type="submit">Update prices</button></form>`;
}

function cmsForm(settings, services, destinations) {
  const siteUrl = `${location.origin}/#home`;
  return `<form class="cms-form" id="cms-form"><h2>Website customization</h2><div class="form-grid"><label>Website name<input name="website_name" value="${escapeAdmin(settings.website_name || '')}"></label><label>Headline<input name="headline" value="${escapeAdmin(settings.headline || '')}"></label><label>Hero subtitle<textarea name="hero_subtitle">${escapeAdmin(settings.hero_subtitle || '')}</textarea></label><label>Phone<input name="phone" value="${escapeAdmin(settings.phone || '')}"></label><label>WhatsApp number<input name="whatsapp" value="${escapeAdmin(settings.whatsapp || '')}"></label><label>Email<input name="email" value="${escapeAdmin(settings.email || '')}"></label><label>Address<input name="address" value="${escapeAdmin(settings.address || '')}"></label><label>Map location<input name="map_query" value="${escapeAdmin(settings.map_query || '')}"></label><label>SEO title<input name="seo_title" value="${escapeAdmin(settings.seo_title || '')}"></label><label>SEO description<textarea name="seo_description">${escapeAdmin(settings.seo_description || '')}</textarea></label><label>Announcement<textarea name="announcement">${escapeAdmin(settings.announcement || '')}</textarea></label><label>About us<textarea name="about">${escapeAdmin(settings.about || '')}</textarea></label></div><button class="btn btn-primary" type="submit">Save website settings</button></form><section class="qr-admin-panel"><h2>Website QR code</h2><img src="https://api.qrserver.com/v1/create-qr-code/?size=500x500&ecc=H&data=${encodeURIComponent(siteUrl)}" alt="Website QR code"><a class="btn btn-primary" href="https://api.qrserver.com/v1/create-qr-code/?size=1000x1000&ecc=H&data=${encodeURIComponent(siteUrl)}" target="_blank" rel="noopener">Download QR code</a></section>`;
}

function escapeAdmin(value = '') { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[char]); }

export function bindAdminPage(api) {
  const loginForm = document.querySelector('#admin-login-form');
  loginForm?.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const data = await api('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(loginForm))) });
      localStorage.setItem('om_admin_token', data.token);
      location.reload();
    } catch (error) {
      const field = document.querySelector('#admin-login-error');
      if (field) field.textContent = error.message;
    }
  });

  const token = localStorage.getItem('om_admin_token');
  if (!token) return;
  const adminApi = (path, options = {}) => api(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) }
  });

  document.querySelectorAll('[data-admin-tab]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-admin-tab]').forEach(item => item.classList.remove('active'));
    document.querySelectorAll('.admin-tab').forEach(tab => tab.classList.remove('active'));
    button.classList.add('active');
    document.querySelector(`#tab-${button.dataset.adminTab}`)?.classList.add('active');
  }));

  document.querySelector('#cms-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    await adminApi('/admin/settings', { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
    alert('Website settings saved.');
  });

  document.querySelectorAll('[data-pricing-vehicle]').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    await adminApi(`/admin/pricing/${form.dataset.pricingVehicle}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    alert('Prices updated.');
  }));

  document.querySelectorAll('[data-save-booking]').forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.saveBooking;
    const status = document.querySelector(`[data-booking-status="${id}"]`)?.value;
    const admin_notes = document.querySelector(`[data-booking-note="${id}"]`)?.value;
    await adminApi(`/admin/bookings/${id}`, { method: 'PUT', body: JSON.stringify({ status, admin_notes }) });
  }));

  document.querySelector('#export-bookings')?.addEventListener('click', async () => {
    const result = await adminApi('/admin/bookings');
    const columns = ['id','customer_name','mobile_number','pickup_location','destination','travel_date','return_date','passengers','vehicle_name','trip_type','status','admin_notes'];
    const rows = [columns.join(','), ...result.data.map(item => columns.map(column => `"${String(item[column] || '').replace(/"/g,'""')}"`).join(','))];
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    if (url) { const link = document.createElement('a'); link.href = url; link.download = 'om-tours-enquiries.csv'; link.click(); URL.revokeObjectURL(url); }
  });

  document.querySelectorAll('[data-review-action]').forEach(button => button.addEventListener('click', async () => {
    await adminApi(`/admin/reviews/${button.dataset.reviewId}`, { method: 'PUT', body: JSON.stringify({ status: button.dataset.reviewAction }) });
    location.reload();
  }));
  document.querySelectorAll('[data-delete-review]').forEach(button => button.addEventListener('click', async () => {
    if (confirm('Delete this review?')) { await adminApi(`/admin/reviews/${button.dataset.deleteReview}`, { method: 'DELETE' }); location.reload(); }
  }));
  document.querySelectorAll('[data-delete-vehicle]').forEach(button => button.addEventListener('click', async () => {
    if (confirm('Delete this vehicle?')) { await adminApi(`/admin/vehicles/${button.dataset.deleteVehicle}`, { method: 'DELETE' }); location.reload(); }
  }));
  const formPanel = document.querySelector('#vehicle-form-panel');
  const vehicleFormElement = document.querySelector('#admin-vehicle-form');
  const photoInput = vehicleFormElement?.elements.namedItem('photo_url');
  const photoPreview = document.querySelector('#vehicle-photo-preview');

  const showVehicleForm = vehicle => {
    if (!formPanel || !vehicleFormElement) return;
    vehicleFormElement.reset();
    vehicleFormElement.elements.namedItem('vehicle_id').value = vehicle?.id || '';
    vehicleFormElement.elements.namedItem('name').value = vehicle?.name || '';
    vehicleFormElement.elements.namedItem('category_id').value = vehicle?.category_id || vehicleFormElement.elements.namedItem('category_id').options[0]?.value || '';
    vehicleFormElement.elements.namedItem('photo_url').value = vehicle?.images?.[0] || '';
    vehicleFormElement.elements.namedItem('per_km').value = vehicle?.pricing?.per_km ?? 0;
    vehicleFormElement.elements.namedItem('capacity').value = vehicle?.capacity ?? '';
    vehicleFormElement.elements.namedItem('luggage_capacity').value = vehicle?.luggage_capacity ?? 0;
    vehicleFormElement.elements.namedItem('available').value = String(vehicle?.available ?? true);
    vehicleFormElement.elements.namedItem('ac').value = String(vehicle?.ac ?? true);
    vehicleFormElement.elements.namedItem('description').value = vehicle?.description || '';
    document.querySelector('#vehicle-form-title').textContent = vehicle ? 'Edit vehicle' : 'Add a vehicle';
    document.querySelector('#save-vehicle-button').textContent = vehicle ? 'Save changes' : 'Save vehicle';
    document.querySelector('#vehicle-form-error').textContent = '';
    photoPreview.src = vehicle?.images?.[0] || '';
    photoPreview.hidden = !vehicle?.images?.[0];
    formPanel.hidden = false;
    formPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  document.querySelector('#add-vehicle')?.addEventListener('click', () => showVehicleForm(null));
  document.querySelector('#cancel-vehicle-edit')?.addEventListener('click', () => { formPanel.hidden = true; });
  photoInput?.addEventListener('input', () => {
    photoPreview.src = photoInput.value;
    photoPreview.hidden = !photoInput.value;
  });
  vehicleFormElement?.addEventListener('submit', async event => {
    event.preventDefault();
    const formData = Object.fromEntries(new FormData(vehicleFormElement));
    const id = formData.vehicle_id;
    const payload = {
      name: formData.name.trim(),
      category_id: formData.category_id,
      description: formData.description.trim(),
      capacity: Number(formData.capacity),
      luggage_capacity: Number(formData.luggage_capacity),
      per_km: Number(formData.per_km),
      ac: formData.ac === 'true',
      available: formData.available === 'true',
      images: formData.photo_url.trim() ? [formData.photo_url.trim()] : [],
      pricing: { per_km: Number(formData.per_km), trip_type: 'Outstation' }
    };
    const saveButton = document.querySelector('#save-vehicle-button');
    const error = document.querySelector('#vehicle-form-error');
    saveButton.disabled = true;
    error.textContent = '';
    try {
      await adminApi(id ? `/admin/vehicles/${encodeURIComponent(id)}` : '/admin/vehicles', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      location.reload();
    } catch (requestError) {
      error.textContent = requestError.message;
      saveButton.disabled = false;
    }
  });
  document.querySelectorAll('[data-edit-vehicle]').forEach(button => button.addEventListener('click', async () => {
    try {
      const response = await adminApi('/admin/vehicles');
      const vehicle = response.data.find(item => item.id === button.dataset.editVehicle);
      if (vehicle) showVehicleForm(vehicle);
    } catch (error) {
      alert(error.message);
    }
  }));
}
