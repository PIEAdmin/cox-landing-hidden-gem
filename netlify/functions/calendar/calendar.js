// Cox Landing Calendar API — Netlify Serverless Function
// Uses @netlify/blobs for storage (auto-authenticated in Netlify runtime)

const { getStore } = require('@netlify/blobs');

const cors = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const DEFAULT_STATE = { blockedDates: [], heldDates: [], confirmedDates: [] };

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: cors, body: '' };
  }

  const store = getStore({ name: 'calendar', consistency: 'strong' });

  // GET — return calendar state
  if (event.httpMethod === 'GET') {
    try {
      const data = await store.get('dates', { type: 'json' });
      return { statusCode: 200, headers: cors, body: JSON.stringify(data || DEFAULT_STATE) };
    } catch (e) {
      return { statusCode: 200, headers: cors, body: JSON.stringify(DEFAULT_STATE) };
    }
  }

  // POST — update calendar state or submit a hold request
  if (event.httpMethod === 'POST') {
    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch (e) {
      // Handle URL-encoded Netlify form submission
      const params = new URLSearchParams(event.body);
      if (params.get('form-name') === 'hold-request') {
        // Store the hold request for admin pickup
        const holdData = {
          name: params.get('name'),
          email: params.get('email'),
          phone: params.get('phone') || '',
          eventType: params.get('event-type'),
          date: params.get('date'),
          message: params.get('message') || '',
          submittedAt: new Date().toISOString(),
          status: 'pending'
        };

        // Append to hold requests list
        let holds = [];
        try { holds = (await store.get('hold-requests', { type: 'json' })) || []; } catch (e) {}
        holds.push(holdData);
        await store.setJSON('hold-requests', holds);

        // Also mark the date as held in the calendar
        let cal = DEFAULT_STATE;
        try { cal = (await store.get('dates', { type: 'json' })) || DEFAULT_STATE; } catch (e) {}
        if (!cal.heldDates.find(h => h.date === holdData.date)) {
          cal.heldDates.push({ date: holdData.date, name: holdData.name, email: holdData.email });
          await store.setJSON('dates', cal);
        }

        return { statusCode: 200, headers: { ...cors, 'Content-Type': 'text/html' }, body: '<p>Hold request submitted!</p>' };
      }
      return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'Invalid JSON' }) };
    }

    // Admin calendar update
    if (body.action === 'update') {
      try {
        let cal = DEFAULT_STATE;
        try { cal = (await store.get('dates', { type: 'json' })) || DEFAULT_STATE; } catch (e) {}
        if (body.state) {
          await store.setJSON('dates', body.state);
          return { statusCode: 200, headers: cors, body: JSON.stringify({ success: true }) };
        }
        return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'No state provided' }) };
      } catch (e) {
        return { statusCode: 500, headers: cors, body: JSON.stringify({ error: e.message }) };
      }
    }

    // Admin: get pending hold requests
    if (body.action === 'get-holds') {
      try {
        const holds = (await store.get('hold-requests', { type: 'json' })) || [];
        return { statusCode: 200, headers: cors, body: JSON.stringify(holds) };
      } catch (e) {
        return { statusCode: 200, headers: cors, body: JSON.stringify([]) };
      }
    }

    // Admin: update a hold request status
    if (body.action === 'update-hold') {
      try {
        let holds = (await store.get('hold-requests', { type: 'json' })) || [];
        const idx = holds.findIndex(h => h.date === body.date && h.email === body.email);
        if (idx >= 0) holds[idx].status = body.status;
        await store.setJSON('hold-requests', holds);
        return { statusCode: 200, headers: cors, body: JSON.stringify({ success: true }) };
      } catch (e) {
        return { statusCode: 500, headers: cors, body: JSON.stringify({ error: e.message }) };
      }
    }

    return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'Unknown action' }) };
  }

  return { statusCode: 405, headers: cors, body: JSON.stringify({ error: 'Method not allowed' }) };
};
