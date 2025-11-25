// server.js
require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// MTN MoMo Configuration
const MTN_BASE_URL = process.env.MTN_BASE_URL || 'https://sandbox.momodeveloper.mtn.com';
const SUBSCRIPTION_KEY = process.env.MTN_SUBSCRIPTION_KEY;
const API_USER = process.env.MTN_API_USER;
const API_KEY = process.env.MTN_API_KEY;

// Helper function to get access token
async function getAccessToken() {
  try {
    const auth = Buffer.from(`${API_USER}:${API_KEY}`).toString('base64');
    
    const response = await axios.post(
      `${MTN_BASE_URL}/collection/token/`,
      {},
      {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY
        }
      }
    );
    
    return response.data.access_token;
  } catch (error) {
    console.error('Error getting access token:', error.response?.data || error.message);
    throw error;
  }
}

// Endpoint to request payment
app.post('/api/request-payment', async (req, res) => {
  try {
    const { amount, currency, phoneNumber, externalId, payerMessage, payeeNote } = req.body;

    // Validate required fields
    if (!amount || !currency || !phoneNumber || !externalId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: amount, currency, phoneNumber, externalId'
      });
    }

    // Get access token
    const accessToken = await getAccessToken();

    // Generate unique reference ID
    const referenceId = require('crypto').randomUUID();

    // Request to pay
    const paymentResponse = await axios.post(
      `${MTN_BASE_URL}/collection/v1_0/requesttopay`,
      {
        amount: amount.toString(),
        currency: currency,
        externalId: externalId,
        payer: {
          partyIdType: 'MSISDN',
          partyId: phoneNumber
        },
        payerMessage: payerMessage || 'Payment request',
        payeeNote: payeeNote || 'Payment for services'
      },
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Reference-Id': referenceId,
          'X-Target-Environment': 'sandbox',
          'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY,
          'Content-Type': 'application/json'
        }
      }
    );

    res.json({
      success: true,
      referenceId: referenceId,
      message: 'Payment request initiated successfully'
    });

  } catch (error) {
    console.error('Payment request error:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      message: 'Payment request failed',
      error: error.response?.data || error.message
    });
  }
});

// Endpoint to check payment status
app.get('/api/payment-status/:referenceId', async (req, res) => {
  try {
    const { referenceId } = req.params;

    // Get access token
    const accessToken = await getAccessToken();

    // Check payment status
    const statusResponse = await axios.get(
      `${MTN_BASE_URL}/collection/v1_0/requesttopay/${referenceId}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Target-Environment': 'sandbox',
          'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY
        }
      }
    );

    res.json({
      success: true,
      status: statusResponse.data.status,
      data: statusResponse.data
    });

  } catch (error) {
    console.error('Status check error:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to check payment status',
      error: error.response?.data || error.message
    });
  }
});

// Endpoint to get account balance
app.get('/api/account-balance', async (req, res) => {
  try {
    const accessToken = await getAccessToken();

    const balanceResponse = await axios.get(
      `${MTN_BASE_URL}/collection/v1_0/account/balance`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Target-Environment': 'sandbox',
          'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY
        }
      }
    );

    res.json({
      success: true,
      balance: balanceResponse.data
    });

  } catch (error) {
    console.error('Balance check error:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to get account balance',
      error: error.response?.data || error.message
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'MTN MoMo Backend Server is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`MTN MoMo Backend Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.MTN_BASE_URL ? 'Custom' : 'Sandbox (default)'}`);
});