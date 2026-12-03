import { Router } from 'express';

const GOOGLE_TIMEOUT_MS = 15_000;

async function forwardGoogleRequest(url: string, init: RequestInit) {
  const googleRes = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
  });
  const text = await googleRes.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { status: googleRes.status, data };
}

export function createGoogleProxyRouter(): Router {
  const router = Router();

  router.post('/api/google/forms', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: 'Missing Authorization header' });
      }
      const { status, data } = await forwardGoogleRequest('https://forms.googleapis.com/v1/forms', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(req.body),
      });
      return res.status(status).json(data);
    } catch (err: any) {
      console.error('[/api/google/forms] Proxy error:', err);
      return res.status(500).json({ error: err?.message || 'Internal server error proxying to Google Forms' });
    }
  });

  router.post('/api/google/forms/:formId/batchUpdate', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: 'Missing Authorization header' });
      }
      const { formId } = req.params;
      const { status, data } = await forwardGoogleRequest(
        `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(req.body),
        }
      );
      return res.status(status).json(data);
    } catch (err: any) {
      console.error('[/api/google/forms/:formId/batchUpdate] Proxy error:', err);
      return res.status(500).json({ error: err?.message || 'Internal server error proxying batchUpdate' });
    }
  });

  router.get('/api/google/forms/:formId', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: 'Missing Authorization header' });
      }
      const { formId } = req.params;
      const { status, data } = await forwardGoogleRequest(
        `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}`,
        {
          headers: { Authorization: authHeader },
        }
      );
      return res.status(status).json(data);
    } catch (err: any) {
      console.error('[/api/google/forms/:formId] Proxy error:', err);
      return res.status(500).json({ error: err?.message || 'Internal server error fetching form details' });
    }
  });

  router.get('/api/google/forms/:formId/responses', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: 'Missing Authorization header' });
      }
      const { formId } = req.params;
      const { status, data } = await forwardGoogleRequest(
        `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}/responses`,
        {
          headers: { Authorization: authHeader },
        }
      );
      return res.status(status).json(data);
    } catch (err: any) {
      console.error('[/api/google/forms/:formId/responses] Proxy error:', err);
      return res.status(500).json({ error: err?.message || 'Internal server error fetching form responses' });
    }
  });

  router.get('/api/google/drive/forms', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: 'Missing Authorization header' });
      }
      const query = encodeURIComponent("mimeType='application/vnd.google-apps.form' and trashed=false");
      const fields = encodeURIComponent('files(id,name,webViewLink,createdTime,modifiedTime)');
      const url = `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime%20desc&fields=${fields}&pageSize=25`;
      const { status, data } = await forwardGoogleRequest(url, {
        headers: { Authorization: authHeader },
      });
      return res.status(status).json(data);
    } catch (err: any) {
      console.error('[/api/google/drive/forms] Proxy error:', err);
      return res.status(500).json({ error: err?.message || 'Internal server error fetching drive forms' });
    }
  });

  return router;
}
