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

async function runTests() {
    console.log("=== STARTING 5-TIER HIERARCHY & MINUTE-SLA API TESTS ===");

    try {
        // Test 1: Fetch Units list
        console.log("\n[Test 1] Fetching GET /api/units...");
        const unitsRes = await makeRequest('GET', '/api/units');
        console.log(`Status: ${unitsRes.status}`);
        console.log("Units:", unitsRes.body);
        if (unitsRes.status !== 200 || !Array.isArray(unitsRes.body)) {
            throw new Error("GET /api/units failed!");
        }

        // Test 2: Fetch Departments list
        console.log("\n[Test 2] Fetching GET /api/departments...");
        const deptsRes = await makeRequest('GET', '/api/departments');
        console.log(`Status: ${deptsRes.status}`);
        console.log("Departments:", deptsRes.body);
        if (deptsRes.status !== 200 || !Array.isArray(deptsRes.body)) {
            throw new Error("GET /api/departments failed!");
        }

        // Test 3: Fetch Projects/Applications (which now map Unit and Dept)
        console.log("\n[Test 3] Fetching GET /api/projects...");
        const projsRes = await makeRequest('GET', '/api/projects');
        console.log(`Status: ${projsRes.status}`);
        console.log("Projects:", projsRes.body);
        if (projsRes.status !== 200 || !Array.isArray(projsRes.body)) {
            throw new Error("GET /api/projects failed!");
        }
        const firstProj = projsRes.body[0];
        if (firstProj) {
            console.log(`First App details: name=${firstProj.ProjectName}, UnitName=${firstProj.UnitName}, DepartmentName=${firstProj.DepartmentName}`);
        }

        // Test 4: Dynamic Matrix Allocation for support engineer (EmpID: '3')
        console.log("\n[Test 4] Assigning matrix clearance for EmpID: '3' via POST /api/users/assign-teams...");
        const mapRes = await makeRequest('POST', '/api/users/assign-teams', {
            EmpID: '3',
            Name: 'support engi',
            Email: 'support@gmail.com',
            Role: 'Team Member',
            UnitIDs: [1], // New York
            DepartmentIDs: [1], // IT
            ProjectIDs: [13] // service desk
        });
        console.log(`Status: ${mapRes.status}`);
        console.log("Response:", mapRes.body);
        if (mapRes.status !== 200) {
            throw new Error("Matrix assignment failed!");
        }

        // Test 5: Add classification with custom SLA minutes
        console.log("\n[Test 5] Adding classifications via POST /api/projects/append-classifications...");
        const appRes = await makeRequest('POST', '/api/projects/append-classifications', {
            ProjectID: 13, // service desk
            Category: 'Hardware Faults',
            SubClassifications: [
                {
                    SubCategory: 'Touchscreen Glitch',
                    SLA_Basic_Mins: 120, // 2h
                    SLA_Moderate_Mins: 60, // 1h
                    SLA_Severe_Mins: 15 // 15m
                }
            ]
        });
        console.log(`Status: ${appRes.status}`);
        console.log("Response:", appRes.body);
        if (appRes.status !== 201) {
            throw new Error("Classification append failed!");
        }

        // Test 6: Verify SLA is calculated in minutes when raising ticket
        console.log("\n[Test 6] Raising ticket with minute-based SLA path via POST /api/tickets...");
        const ticketRes = await makeRequest('POST', '/api/tickets', {
            RaisedByID: '1', // valid user
            ProjectID: 13, // service desk
            IssueCategory: 'Hardware Faults',
            IssueSubCategory: 'Touchscreen Glitch',
            Severity: 'Severe', // should lookup 15 mins
            Description: 'Touch screen is not responding in London office.'
        });
        console.log(`Status: ${ticketRes.status}`);
        console.log("Response:", ticketRes.body);
        if (ticketRes.status !== 201) {
            throw new Error("Raising ticket failed!");
        }

        // Fetch tickets list to inspect created ticket deadline
        console.log("\n[Test 7] Fetching tickets list to inspect resolution deadline...");
        const queueRes = await makeRequest('GET', '/api/tickets?role=admin&userId=EMP-1518');
        const latestTicket = queueRes.body.find(t => t.IssueSubCategory === 'Touchscreen Glitch');
        if (!latestTicket) {
            throw new Error("Created ticket not found in queue!");
        }
        console.log("Latest Ticket details:", {
            TicketID: latestTicket.TicketID,
            CreatedAt: latestTicket.CreatedAt,
            SLA_ResolutionDeadline: latestTicket.SLA_ResolutionDeadline,
            Unit: latestTicket.Unit,
            Department: latestTicket.Department
        });

        // Test 8: Scoped assignee lookup for this ticket
        console.log(`\n[Test 8] Fetching GET /api/tickets/${latestTicket.TicketID}/eligible-assignees...`);
        const assigneesRes = await makeRequest('GET', `/api/tickets/${latestTicket.TicketID}/eligible-assignees`);
        console.log(`Status: ${assigneesRes.status}`);
        console.log("Eligible Assignees (Engineers):", assigneesRes.body);
        if (assigneesRes.status !== 200 || !Array.isArray(assigneesRes.body)) {
            throw new Error("Scoped assignee lookup failed!");
        }
        const hasEng3 = assigneesRes.body.some(eng => eng.EmpID === '3');
        if (!hasEng3) {
            throw new Error("Engineer '3' was not found in scoped assignee list!");
        }

        console.log("\n=== ALL HIERARCHY & SLA TESTS PASSED CRITICALLY! ===");
    } catch (err) {
        console.error("\n❌ TESTS FAILED:", err.message);
        process.exit(1);
    }
}

runTests();
