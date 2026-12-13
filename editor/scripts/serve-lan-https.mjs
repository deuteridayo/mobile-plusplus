import { request } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { readFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';

const publicPort = Number(process.env.MOBILE_HTTPS_PORT ?? 3000);
const workerPort = Number(process.env.MOBILE_WORKER_PORT ?? 3001);
const localHostname = execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim();
const certificate = {
  key: readFileSync('.local-certs/mobile-cpp-lan.key'),
  cert: readFileSync('.local-certs/mobile-cpp-lan.crt'),
};

const worker = spawn('node_modules/.bin/wrangler', [
  'dev', '--config', 'dist/server/wrangler.json', '--compatibility-date', '2026-08-08',
  '--ip', '127.0.0.1', '--port', String(workerPort),
], { stdio: 'inherit' });

const proxy = createHttpsServer(certificate, (incoming, outgoing) => {
  const upstream = request({
    hostname: '127.0.0.1', port: workerPort, method: incoming.method, path: incoming.url, headers: incoming.headers,
  }, response => {
    outgoing.writeHead(response.statusCode ?? 502, response.headers);
    response.pipe(outgoing);
  });
  upstream.on('error', () => {
    outgoing.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
    outgoing.end('アプリを起動しています。数秒後に再読み込みしてください。');
  });
  incoming.pipe(upstream);
});

proxy.listen(publicPort, '0.0.0.0', () => {
  console.log(`HTTPS LAN server: https://${localHostname}.local:${publicPort}/`);
});
proxy.once('error', error => {
  console.error(`HTTPSサーバーを起動できませんでした: ${error.message}`);
  worker.kill('SIGTERM');
  process.exit(1);
});

function stop() {
  proxy.close();
  worker.kill('SIGTERM');
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
worker.once('exit', code => {
  proxy.close(() => process.exit(code ?? 0));
});
