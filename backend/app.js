
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const authRoutes = require('./authorization/routes');
const app = express();
const eventRoutes = require('./events/routes');

app.use(cors());
app.use(express.json());
app.use('/', authRoutes);
app.use('/events', eventRoutes);

app.get('/status', (req, res) => {
  res.status(200).json({
    status: 'Running',
    message: 'Etkinlix API çalışıyor.'
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
