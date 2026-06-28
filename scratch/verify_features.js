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
    console.log("=== STARTING SERVICE DESK UPGRADE FEATURE VERIFICATION ===");

    try {
        // Test 1: Validate Search Query fallback (non-existent query returns [] status 200)
        console.log("\n[Test 1] Testing Search Query with non-matching search query...");
        const searchRes = await makeRequest('GET', '/api/tickets?role=admin&userId=SYSTEM&searchQuery=XYZ_NON_EXISTENT_TICKET_9999');
        console.log(`Status: ${searchRes.status}`);
        console.log("Result:", searchRes.body);
        if (searchRes.status !== 200) {
            throw new Error(`Failed Search Query test: expected status 200, got ${searchRes.status}`);
        }
        if (!Array.isArray(searchRes.body) || searchRes.body.length !== 0) {
            throw new Error(`Failed Search Query test: expected empty array [], got: ${JSON.stringify(searchRes.body)}`);
        }
        console.log("✅ Test 1 Passed: Empty search query correctly falls back to []");

        // Test 2: Validate Excel Template download endpoint
        console.log("\n[Test 2] Testing SLA Template Exporter GET /api/classifications/download-template...");
        const templateRes = await makeRequest('GET', '/api/classifications/download-template');
        console.log(`Status: ${templateRes.status}`);
        console.log(`Content-Type: ${templateRes.headers['content-type']}`);
        console.log(`Content-Disposition: ${templateRes.headers['content-disposition']}`);
        if (templateRes.status !== 200) {
            throw new Error(`Failed Template Exporter: expected status 200, got ${templateRes.status}`);
        }
        if (!templateRes.headers['content-type'] || !templateRes.headers['content-type'].includes('spreadsheetml')) {
            throw new Error(`Failed Template Exporter: expected Excel content type, got: ${templateRes.headers['content-type']}`);
        }
        console.log("✅ Test 2 Passed: Template exporter generated and served binary spreadsheet successfully");

        // Test 3: Validate Project Soft-Delete
        console.log("\n[Test 3] Testing Project Soft-Delete...");
        // First, create a new temp application profile
        const newProjName = "Temporary Project " + Date.now();
        console.log(`Creating test application profile: "${newProjName}"`);
        const addProjRes = await makeRequest('POST', '/api/projects', {
            ProjectName: newProjName,
            Description: "Temp App for Soft Delete validation",
            UnitID: 1,
            DepartmentID: 1,
            ApplicationURL: "https://temp-app.example.com"
        });
        console.log(`POST /api/projects status: ${addProjRes.status}`);
        if (addProjRes.status !== 201) {
            throw new Error(`Failed to create temporary project, got status ${addProjRes.status}`);
        }

        // Fetch active projects list to find our new project ID
        let projectsRes = await makeRequest('GET', '/api/projects');
        let createdProj = projectsRes.body.find(p => p.ProjectName === newProjName);
        if (!createdProj) {
            throw new Error("Created temporary project was not found in active projects list");
        }
        const tempProjId = createdProj.ProjectID;
        console.log(`Created test project ID: ${tempProjId}`);

        // Soft delete the project
        console.log(`Deactivating project ID: ${tempProjId}...`);
        const delProjRes = await makeRequest('DELETE', `/api/projects/${tempProjId}`);
        console.log(`DELETE /api/projects/${tempProjId} status: ${delProjRes.status}`);
        if (delProjRes.status !== 200) {
            throw new Error(`DELETE project endpoint failed, status ${delProjRes.status}`);
        }

        // Verify it is no longer returned in GET /api/projects
        projectsRes = await makeRequest('GET', '/api/projects');
        createdProj = projectsRes.body.find(p => p.ProjectID === tempProjId);
        if (createdProj) {
            throw new Error("Soft-deactivated project is still returned by active projects list!");
        }
        console.log("✅ Test 3 Passed: Project soft-deleted successfully and excluded from list");

        // Test 4: Validate Classification Soft-Delete
        console.log("\n[Test 4] Testing Classification Soft-Delete...");
        // Append a classification under Project ID 1 (SAP ERP Enterprise Support)
        const customSubCat = "Fault-" + Date.now();
        console.log(`Appending test classification mapping: Software -> ${customSubCat}`);
        const addClassRes = await makeRequest('POST', '/api/projects/append-classifications', {
            ProjectID: 1,
            Category: "Software",
            SubClassifications: [
                {
                    SubCategory: customSubCat,
                    SLA_Basic_Mins: 60,
                    SLA_Moderate_Mins: 30,
                    SLA_Severe_Mins: 10
                }
            ]
        });
        console.log(`POST /api/projects/append-classifications status: ${addClassRes.status}`);
        if (addClassRes.status !== 201) {
            throw new Error(`Failed to append classification, status ${addClassRes.status}`);
        }

        // Fetch classifications to find the ID
        let classListRes = await makeRequest('GET', '/api/classifications');
        let createdClass = classListRes.body.find(c => c.ProjectID === 1 && c.Category === "Software" && c.SubCategory === customSubCat);
        if (!createdClass) {
            throw new Error("Appended classification was not found in active classification list");
        }
        const tempClassId = createdClass.ClassificationID;
        console.log(`Created classification ID: ${tempClassId}`);

        // Soft delete classification
        console.log(`Deactivating classification ID: ${tempClassId}...`);
        const delClassRes = await makeRequest('DELETE', `/api/classifications/${tempClassId}`);
        console.log(`DELETE /api/classifications/${tempClassId} status: ${delClassRes.status}`);
        if (delClassRes.status !== 200) {
            throw new Error(`DELETE classification endpoint failed, status ${delClassRes.status}`);
        }

        // Verify it is no longer returned in GET /api/classifications
        classListRes = await makeRequest('GET', '/api/classifications');
        createdClass = classListRes.body.find(c => c.ClassificationID === tempClassId);
        if (createdClass) {
            throw new Error("Soft-deactivated classification is still returned by active classification list!");
        }
        console.log("✅ Test 4 Passed: Classification soft-deleted successfully and excluded from list");

        // Test 5: Validate Bulk Ingestion Matrix Importer
        console.log("\n[Test 5] Testing Bulk Excel Classification Matrix Importer POST /api/classifications/bulk-import...");
        
        // Generate mock Excel workbook buffer containing classifications
        const bulkCat1Name = "BulkCategory_" + Date.now();
        const wb = xlsx.utils.book_new();
        const importRows = [
            {
                "Application Name": "SAP ERP Enterprise Support",
                "Ticket Type": "Service Request",
                "Category": bulkCat1Name,
                "Sub-Classification": "Imported Diagnostic A",
                "Basic SLA": 120,
                "Moderate SLA": 60,
                "Severe SLA": 30
            },
            {
                "Application Name": "SAP ERP Enterprise Support",
                "Ticket Type": "Service Request",
                "Category": bulkCat1Name,
                "Sub-Classification": "Imported Diagnostic B",
                "Basic SLA": 240,
                "Moderate SLA": 120,
                "Severe SLA": 60
            }
        ];
        const ws = xlsx.utils.json_to_sheet(importRows);
        xlsx.utils.book_append_sheet(wb, ws, "ClassificationsToImport");
        const excelBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

        // Construct multipart form data
        const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
        
        // Fields: ProjectID and File
        let payloadParts = [];
        
        // ProjectID field
        payloadParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="ProjectID"\r\n\r\n1\r\n`));
        
        // File field
        payloadParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="bulk_import_test.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`));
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
            throw new Error(`Failed bulk import: expected status 200, got ${importRes.status}`);
        }
        if (importRes.body.count !== 2) {
            throw new Error(`Failed bulk import: expected count 2, got ${importRes.body.count}`);
        }

        // Fetch classifications and verify that they were inserted
        const verifyClassListRes = await makeRequest('GET', '/api/classifications');
        const insertedA = verifyClassListRes.body.find(c => c.ProjectID === 1 && c.Category === bulkCat1Name && c.SubCategory === "Imported Diagnostic A");
        const insertedB = verifyClassListRes.body.find(c => c.ProjectID === 1 && c.Category === bulkCat1Name && c.SubCategory === "Imported Diagnostic B");
        
        if (!insertedA || !insertedB) {
            throw new Error("Bulk imported classifications are missing in GET /api/classifications");
        }
        console.log("Found imported classifications successfully:", { insertedA, insertedB });
        console.log("✅ Test 5 Passed: Bulk Excel classification matrix ingestion completed successfully");

        console.log("\n=== ALL UPGRADE FEATURE TESTS PASSED SUCCESSFULLY! ===");
    } catch (err) {
        console.error("\n❌ TESTS FAILED:", err.message);
        process.exit(1);
    }
}

runTests();
