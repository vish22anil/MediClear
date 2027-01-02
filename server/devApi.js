// Vercel runs the api folder when the site is live. This does the same job for
// "npm run dev".
export function devApi() {
  return {
    name: 'mediclear-dev-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res, next) => {
        const name = req.url.split('?')[0].slice(1);
        if (req.method !== 'POST' || !['analyze', 'chat', 'names', 'translate'].includes(name)) return next();
        try {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const { POST } = await server.ssrLoadModule(`/api/${name}.js`);
          const response = await POST(
            new Request(`http://${req.headers.host}/api/${name}`, {
              method: 'POST',
              headers: { ...req.headers },
              body: Buffer.concat(chunks),
            })
          );
          res.statusCode = response.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(await response.text());
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
