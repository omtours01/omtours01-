import crypto from 'crypto';

export function hashPassword(value) {
  return crypto.createHash('sha256').update(value + 'om-tours-salt').digest('hex');
}

export function seedData() {
  return {
    vehicle_categories: [
      { id: 'cat-bus-50', name: '50 Seater Bus', sort_order: 1 },
      { id: 'cat-bus-30', name: '30 Seater Bus', sort_order: 2 },
      { id: 'cat-temp-15', name: '15 Seater Tempo Traveller', sort_order: 3 },
      { id: 'cat-cars', name: 'Cars for Rent', sort_order: 4 }
    ],
    vehicles: [
      { id: 'vehicle-50-seater', category_id: 'cat-bus-50', name: 'Executive 50 Seater Coach', description: 'Comfortable long-distance coach for events and group travel.', capacity: 50, luggage_capacity: 50, ac: true, images: ['https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=85'], available: true, featured: true, sort_order: 1, specs: ['Pushback or reclining seats', 'Air conditioning', 'Experienced driver'], created_at: new Date().toISOString() },
      { id: 'vehicle-30-seater', category_id: 'cat-bus-30', name: 'Premium 30 Seater Bus', description: 'Compact group coach for outings, family trips and corporate travel.', capacity: 30, luggage_capacity: 30, ac: true, images: ['https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=85'], available: true, featured: true, sort_order: 2, specs: ['Comfortable seating', 'Air conditioning', 'Music and microphone'], created_at: new Date().toISOString() },
      { id: 'vehicle-tempo-15', category_id: 'cat-temp-15', name: '15 Seater Tempo Traveller', description: 'Flexible premium vehicle for family and small-group journeys.', capacity: 15, luggage_capacity: 12, ac: true, images: ['https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=85'], available: true, featured: true, sort_order: 3, specs: ['Pushback seats', 'Air conditioning', 'Charging points'], created_at: new Date().toISOString() },
      { id: 'vehicle-suv', category_id: 'cat-cars', name: 'Premium SUV', description: 'Private, comfortable travel for families and airport transfers.', capacity: 6, luggage_capacity: 4, ac: true, images: ['https://images.unsplash.com/photo-1502877338535-766e1452684a?auto=format&fit=crop&w=1200&q=85'], available: true, featured: true, sort_order: 4, specs: ['Comfortable seating', 'Air conditioning', 'Airport-ready'], created_at: new Date().toISOString() }
    ],
    pricing_rules: [],
    bookings: [],
    reviews: [],
    website_settings: [{
      id: 'main',
      website_name: 'OM Tours & Travels',
      headline: 'Every Journey Deserves Comfort.',
      hero_subtitle: 'Premium buses, Tempo Travellers and cars for family trips, weddings, corporate travel and outstation journeys.',
      hero_images: ['https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1800&q=85'],
      phone: '+91 90671 59983',
      whatsapp: '919067159983',
      email: 'omtoursandtravel01@gmail.com',
      address: 'Chhatrapati Sambhajinagar, Maharashtra',
      map_query: 'Chhatrapati Sambhajinagar, Maharashtra',
      about: 'OM Tours & Travels provides carefully planned, comfortable group travel with reliable vehicles and professional drivers.',
      announcement: '',
      social_links: { instagram: '', facebook: '' },
      seo_title: 'OM Tours & Travels | Premium Vehicle Rentals',
      seo_description: 'Book buses, Tempo Travellers and cars for local, outstation and custom tours.'
    }],
    services: [
      { id: 'service-local', name: 'Local travel', description: 'Comfortable local movement for guests and teams.', active: true },
      { id: 'service-outstation', name: 'Outstation trips', description: 'Reliable one-way and round-trip travel.', active: true },
      { id: 'service-family', name: 'Family tours', description: 'Thoughtfully planned family journeys.', active: true },
      { id: 'service-corporate', name: 'Corporate travel', description: 'Punctual transport for meetings and events.', active: true },
      { id: 'service-group', name: 'Group transportation', description: 'Coordinated transport for every group size.', active: true },
      { id: 'service-wedding', name: 'Wedding transportation', description: 'Elegant guest movement for your celebration.', active: true },
      { id: 'service-airport', name: 'Airport transfers', description: 'On-time airport pickup and drop service.', active: true },
      { id: 'service-custom', name: 'Custom tour packages', description: 'Itineraries built around your plans.', active: true }
    ],
    destinations: [
      { id: 'dest-ajanta', name: 'Ajanta', description: 'Heritage and caves', active: true },
      { id: 'dest-ellora', name: 'Ellora', description: 'Monuments and heritage', active: true },
      { id: 'dest-konkan', name: 'Konkan', description: 'Coastal escapes', active: true }
    ],
    media: [],
    admin_users: [{ id: 'admin-1', name: 'Admin', email: 'admin@omtours.in', password_hash: hashPassword('admin123'), role: 'SUPER_ADMIN', active: true }]
  };
}
