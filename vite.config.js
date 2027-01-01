import { writeFileSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';

export default {
  base: './', // works from any address, such as github.io/vasto-1994/
  build: { target: 'esnext' },
  server: { host: '127.0.0.1', watch: { ignored: ['**/renders/**'] } },
  plugins: [{
    name: 'save-renders',
    configureServer(s) {
      s.middlewares.use('/__shot', (req, res) => {
        const c = [];
        req.on('data', (d) => c.push(d)).on('end', () => {
          mkdirSync('renders', { recursive: true });
          writeFileSync('renders/' + basename(req.url), Buffer.concat(c)); res.end('ok');
        });
      });
    },
  }],
};
