const express = require('express');
const cors = require('cors');
const { Low, JSONFile } = require('lowdb');
const { nanoid } = require('nanoid');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const file = path.join(__dirname, 'db.json');
const adapter = new JSONFile(file);
const db = new Low(adapter);

async function initDB(){
  await db.read();
  db.data = db.data || { services: [], bookings: [] };

  // seed some services if empty
  if(db.data.services.length === 0){
    db.data.services = [
      { id: nanoid(), name: "Basic Fade", price: 150, description: "Quick tidy up with clippers (includes wash & scrub)." },
      { id: nanoid(), name: "Full Cut", price: 300, description: "Premium full cut with steam, wash, and styling." },
      { id: nanoid(), name: "Beard Trim", price: 100, description: "Precision beard shaping and treatment." }
    ];
    await db.write();
  }
}

initDB();

// Get all services
app.get('/api/services', async (req, res) => {
  await db.read();
  res.json(db.data.services);
});

// Add a service (owner/admin)
app.post('/api/services', async (req, res) => {
  const { name, price, description } = req.body;
  if(!name || !price) return res.status(400).json({ error: 'name and price required' });
  const service = { id: nanoid(), name, price: Number(price), description: description || "" };
  await db.read();
  db.data.services.push(service);
  await db.write();
  res.json(service);
});

// Create a booking
// Booking includes: id, customerName, phone, serviceId, date, time. Calculates owner premium 50 birr and splits remainder 50/50.
app.post('/api/bookings', async (req, res) => {
  const { customerName, phone, serviceId, date, time } = req.body;
  if(!customerName || !phone || !serviceId) return res.status(400).json({ error: 'missing fields' });
  await db.read();
  const service = db.data.services.find(s => s.id === serviceId);
  if(!service) return res.status(400).json({ error: 'service not found' });

  const total = Number(service.price);
  const ownerFixed = 50; // fixed premium for owner
  const remainder = Math.max(0, total - ownerFixed);
  const ownerShare = ownerFixed + (remainder / 2);
  const barberShare = remainder / 2;

  const booking = {
    id: nanoid(),
    customerName,
    phone,
    serviceId,
    serviceName: service.name,
    date: date || null,
    time: time || null,
    total,
    ownerShare,
    barberShare,
    createdAt: new Date().toISOString()
  };
  db.data.bookings.push(booking);
  await db.write();
  res.json(booking);
});

// Get bookings (for admin)
app.get('/api/bookings', async (req, res) => {
  await db.read();
  res.json(db.data.bookings);
});

app.listen(PORT, () => {
  console.log(`Fade Factory backend running on port ${PORT}`);
});
