import express from 'express';

const app = express();
const TARGET = 'https://googleapis.com';

app.use(express.raw({ type: '*/*', limit: '10mb' }));

// 1. OAuth Discovery Metadata (Required by Gemini's MCP validator)
app.get('/.well-known/oauth-protected-resource', (req, res) => {
  const baseUrl = `https://${req.get('host')}`;
  res.json({
    resource: `${baseUrl}/mcp`,
    authorization_servers: [baseUrl]
  });
});

app.get('/.well-known/oauth-authorization-server', (req, res) => {
  res.json({
    issuer: 'https://google.com',
    authorization_endpoint: 'https://google.com/o/oauth2/v2/auth',
    token_endpoint: 'https://googleapis.com',
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    scopes_supported: [
      'openid',
      'email',
      'https://googleapis.com'
    ]
  });
});

// 2. Forward all /mcp requests to Google Colab
app.all('/mcp', async (req, res) => {
  try {
    const headers = { ...req.headers };
    delete headers.host;
    delete headers['content-length'];

    const response = await fetch(TARGET, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : req.body,
    });

    // If Gemini probes /mcp without a token, return standard 401 with resource metadata
    if (response.status === 401 || response.status === 403) {
      const baseUrl = `https://${req.get('host')}`;
      res.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="${baseUrl}/.well-known/oauth-protected-resource"`
      );
    }

    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!['content-encoding', 'transfer-encoding'].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });

    const buffer = Buffer.from(await response.arrayBuffer());
    res.send(buffer);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/', (req, res) => res.send('Colab MCP Bridge is running!'));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Bridge listening on ${port}`));
