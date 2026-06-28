const http = require('http');
const xlsx = require('xlsx');

const BASE_URL = 'http://127.0.0.1:5000';

function makeRequest(method, path, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const url = `${BASE_URL}${path}`;
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        const req = http.request(url, options, (res) => {
            let chunks = [];
            res.on('data', (chunk) => { chunks.push(chunk); });
            res.on('end', () => {
                const buffer = Buffer.concat(chunks);
                let parsed = buffer.toString('utf8');
                if (res.headers['content-type'] && res.headers['content-type'].includes('application/json')) {
                    try {
                        parsed = JSON.parse(parsed);
                    } catch (e) {}
                }
                resolve({ status: res.statusCode, headers: res.headers, body: parsed, rawBody: buffer });
            });
        });

        req.on('error', (err) => { reject(err); });

        if (body) {
            if (Buffer.isBuffer(body)) {
                req.write(body);
            } else {
                req.write(JSON.stringify(body));
            }
        }
        req.end();
    });
}

async function runTests() {
    console.log("=== STARTING AUTONOMOUS BULK INGESTION REFRACTOR VERIFICATION ===");

    try {
        // Step 1: Verify download-template format contains correct headers
        console.log("\n[Step 1] Checking GET /api/classifications/download-template...");
        const templateRes = await makeRequest('GET', '/api/classifications/download-template');
        console.log(`Status: ${templateRes.status}`);
        if (templateRes.status !== 200) {
            throw new Error(`Failed to download template: status ${templateRes.status}`);
        }
        const workbook = xlsx.read(templateRes.rawBody, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rows = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
        const headers = rows[0];
        console.log("Downloaded template headers:", headers);

        const expectedHeaders = ['Unit/Location', 'Department', 'Application Name', 'Ticket Type', 'Category', 'SubCategory', 'SLA Basic (Mins)', 'SLA Moderate (Mins)', 'SLA Severe (Mins)'];
        for (let i = 0; i < expectedHeaders.length; i++) {
            if (headers[i] !== expectedHeaders[i]) {
                throw new Error(`Header mismatch at index ${i}: expected "${expectedHeaders[i]}", got "${headers[i]}"`);
            }
        }
        console.log("✅ Step 1 Passed: Template headers sequence is exactly correct!");

        // Step 2: Upload new autonomous classifications via bulk-import
        console.log("\n[Step 2] Importing new data via POST /api/classifications/bulk-import...");
        const suffix = Date.now().toString().slice(-4);
        const testUnit = `Tokyo_${suffix}`;
        const testDept = `Research_${suffix}`;
        const testApp = `Quantum Sim_${suffix}`;
        const testCat = `Quantum Core_${suffix}`;

        // Construct mock workbook buffer with new Unit, Dept, App, SLA
        const wb = xlsx.utils.book_new();
        const importData = [
            ["Unit/Location", "Department", "Application Name", "Ticket Type", "Category", "SubCategory", "SLA Basic (Mins)", "SLA Moderate (Mins)", "SLA Severe (Mins)"],
            [testUnit, testDept, testApp, "Incident Request", testCat, "Laser Decoherence", 60, 30, 10],
            [testUnit, testDept, testApp, "Service Request", testCat, "Helium Refill", 480, 240, 60]
        ];
        const ws = xlsx.utils.aoa_to_sheet(importData);
        xlsx.utils.book_append_sheet(wb, ws, "BulkImportSheet");
        const excelBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

        // Construct multipart form-data payload (with file only)
        const boundary = '----WebKitFormBoundaryRefactor' + Math.random().toString(36).substring(2);
        let payloadParts = [];
        payloadParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="test_refactor_bulk.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`));
        payloadParts.push(excelBuffer);
        payloadParts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

        const finalPayload = Buffer.concat(payloadParts);

        const importRes = await makeRequest('POST', '/api/classifications/bulk-import', finalPayload, {
            'Content-Type': `multipart/form-data; boundary=${boundary}`,
            'Content-Length': finalPayload.length
        });

        console.log(`POST /api/classifications/bulk-import status: ${importRes.status}`);
        console.log("Response:", importRes.body);
        if (importRes.status !== 200) {
            throw new Error(`Failed bulk import: expected status 200, got ${importRes.status}. Details: ${JSON.stringify(importRes.body)}`);
        }
        if (importRes.body.count !== 2) {
            throw new Error(`Failed bulk import count: expected 2, got ${importRes.body.count}`);
        }
        console.log("✅ Step 2 Passed: Ingestion request completed successfully and reported correct count.");

        // Step 3: Verify the Unit was dynamically created
        console.log("\n[Step 3] Verifying Unit creation via GET /api/units...");
        const unitsRes = await makeRequest('GET', '/api/units');
        const foundUnit = unitsRes.body.find(u => u.UnitName === testUnit);
        if (!foundUnit) {
            throw new Error(`Dynamic Unit "${testUnit}" was not created!`);
        }
        console.log("Found unit:", foundUnit);
        console.log("✅ Step 3 Passed: Dynamic Unit creation verified!");

        // Step 4: Verify the Department was dynamically created
        console.log("\n[Step 4] Verifying Department creation via GET /api/departments...");
        const deptsRes = await makeRequest('GET', '/api/departments');
        const foundDept = deptsRes.body.find(d => d.DepartmentName === testDept);
        if (!foundDept) {
            throw new Error(`Dynamic Department "${testDept}" was not created!`);
        }
        console.log("Found department:", foundDept);
        console.log("✅ Step 4 Passed: Dynamic Department creation verified!");

        // Step 5: Verify the Master Application was dynamically created and linked
        console.log("\n[Step 5] Verifying Application creation and mapping via GET /api/projects...");
        const appsRes = await makeRequest('GET', '/api/projects');
        const foundApp = appsRes.body.find(a => a.ProjectName === testApp);
        if (!foundApp) {
            throw new Error(`Dynamic Application "${testApp}" was not created!`);
        }
        console.log("Found application details:", foundApp);
        if (foundApp.UnitID !== foundUnit.UnitID || foundApp.DepartmentID !== foundDept.DepartmentID) {
            throw new Error(`App linkage failure! Expected UnitID=${foundUnit.UnitID} and DeptID=${foundDept.DepartmentID}, got UnitID=${foundApp.UnitID} and DeptID=${foundApp.DepartmentID}`);
        }
        console.log("✅ Step 5 Passed: Dynamic Application creation and linkage verified!");

        // Step 6: Verify ticket classifications
        console.log("\n[Step 6] Verifying Ticket Classifications via GET /api/classifications...");
        const classRes = await makeRequest('GET', '/api/classifications');
        const classA = classRes.body.find(c => c.ProjectID === foundApp.ProjectID && c.Category === testCat && c.SubCategory === "Laser Decoherence");
        const classB = classRes.body.find(c => c.ProjectID === foundApp.ProjectID && c.Category === testCat && c.SubCategory === "Helium Refill");
        if (!classA || !classB) {
            throw new Error("Ingested classifications are missing from active classifications list!");
        }
        console.log("Found Classification A:", classA);
        console.log("Found Classification B:", classB);

        if (classA.SLA_Basic_Mins !== 60 || classA.SLA_Moderate_Mins !== 30 || classA.SLA_Severe_Mins !== 10 || classA.TicketType !== "Incident Request") {
            throw new Error("Classification A metrics mismatch: " + JSON.stringify(classA));
        }
        if (classB.SLA_Basic_Mins !== 480 || classB.SLA_Moderate_Mins !== 240 || classB.SLA_Severe_Mins !== 60 || classB.TicketType !== "Service Request") {
            throw new Error("Classification B metrics mismatch: " + JSON.stringify(classB));
        }
        console.log("✅ Step 6 Passed: Ingested ticket classification metrics and ticket types verified successfully!");

        console.log("\n=== ALL AUTONOMOUS BULK INGESTION REFRACTOR VERIFICATION PASSED SUCCESSFULLY! ===");

    } catch (err) {
        console.error("\n❌ TESTS FAILED:", err.message);
        process.exit(1);
    }
}

runTests();
