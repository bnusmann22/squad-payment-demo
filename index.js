const express = require('express');
const app = express();
const cors = require('cors');
const axios = require('axios');
const path = require("path");
require('dotenv').config();

const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));  // fixed path

const SQUAD_ENV = process.env.SQUAD_ENV || 'sandbox';
const SQUAD_BASE_URL = process.env.SQUAD_BASE_URL || 'https://sandbox-api-d.squadco.com';  // fixed URL
const CURRENCY = 'NGN';

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', environment: SQUAD_ENV });
});

app.get('/api/config', (req, res) => {
  res.json({
    publicKey: process.env.SQUAD_PUBLIC_KEY || '',
    currency: CURRENCY,
  });
});

app.post('/api/pay', async (req, res) => {
  const { amount, email, customer_name } = req.body;

  if (!Number.isInteger(amount) || amount <= 0) {
    return res.status(400).json({ message: 'amount must be a positive integer in kobo.' });
  }

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ message: 'email is required.' });
  }

  if (!process.env.SQUAD_SECRET_KEY || !process.env.SQUAD_PUBLIC_KEY) {
    return res.status(500).json({ message: 'Squad keys are not configured.' });
  }

  try {
    const response = await axios.post(
      `${SQUAD_BASE_URL}/transaction/initiate`,  // fixed: added 's'
      {
        amount,
        email,
        currency: CURRENCY,
        initiate_type: 'inline',
        customer_name,
        callback_url: process.env.CALLBACK_URL || 'https://your-callback-url.com',
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.SQUAD_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    res.json(response.data);
  } catch (error) {
    console.error('Squad /pay error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      message: error.message,
      details: error.response?.data || null,
    });
  }
});

app.post('/api/virtual-account', async (req, res) => {
  const { virtual_account_number, amount } = req.body;

  if (!virtual_account_number) {
    return res.status(400).json({ message: 'virtual_account_number is required.' });
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    return res.status(400).json({ message: 'amount must be a positive integer in kobo.' });
  }

  if (!process.env.SQUAD_SECRET_KEY) {
    return res.status(500).json({ message: 'Squad secret key is not configured.' });
  }

  try {
    const response = await axios.post(
      `${SQUAD_BASE_URL}/virtual-account/simulate/payment`,
      { virtual_account_number, amount },
      {
        headers: {
          Authorization: `Bearer ${process.env.SQUAD_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    res.json(response.data);
  } catch (error) {
    console.error('Squad /virtual-account error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      message: error.message,
      details: error.response?.data || null,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Squad sandbox tester running on http://localhost:${PORT}`);
  console.log(`Squad mode: ${SQUAD_ENV} (${SQUAD_BASE_URL})`);
});