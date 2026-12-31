import { Readable } from 'node:stream';
import { router } from '../../server.js';

function createRequest(event) {
  const request = Readable.from(event.body ? [Buffer.from(event.body, event.isBase64Encoded ? 'base64' : 'utf8')] : []);
  const query = event.rawQuery ? `?${event.rawQuery}` : '';
  const eventPath = event.path || '/';
  const path = eventPath.replace(/^\/.netlify\/functions\/api/, '/api') || '/api';
  request.method = event.httpMethod || 'GET';
  request.url = `${path}${query}`;
  request.headers = Object.fromEntries(Object.entries(event.headers || {}).map(([key, value]) => [key.toLowerCase(), value]));
  return request;
}

function createResponse() {
  let statusCode = 200;
  const headers = {};
  const chunks = [];
  let resolveResponse;

  const response = new Promise(resolve => { resolveResponse = resolve; });
  const res = {
    setHeader(name, value) { headers[name] = value; },
    writeHead(status, extraHeaders = {}) {
      statusCode = status;
      Object.assign(headers, extraHeaders);
    },
    end(body = '') {
      if (body !== '') chunks.push(Buffer.isBuffer(body) ? body : Buffer.from(String(body)));
      const output = Buffer.concat(chunks);
      resolveResponse({
        statusCode,
        headers,
        body: output.toString('base64'),
        isBase64Encoded: true
      });
    }
  };
  return { res, response };
}

export async function handler(event) {
  const request = createRequest(event);
  const { res, response } = createResponse();
  await router(request, res);
  return response;
}
