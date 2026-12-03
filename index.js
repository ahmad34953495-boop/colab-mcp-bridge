import express from 'express';

const app = express();
const TARGET = 'https://colaboratory.googleapis.com/mcp';

app.use(express.raw({ type: '*/*', limit: '10mb' }));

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
