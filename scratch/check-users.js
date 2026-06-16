const http = require('http');

const BASE_URL = 'http://127.0.0.1:5000';

function makeRequest(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const url = `${BASE_URL}${path}`;
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(url, options, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                let parsed = data;
                if (res.headers['content-type'] && res.headers['content-type'].includes('application/json')) {
                    try {
                        parsed = JSON.parse(data);
                    } catch (e) {}
                }
                resolve({ status: res.statusCode, body: parsed });
            });
        });

        req.on('error', (err) => { reject(err); });

        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function run() {
    const res = await makeRequest('GET', '/api/users');
    console.log("Users:", res.body);
}
run();
