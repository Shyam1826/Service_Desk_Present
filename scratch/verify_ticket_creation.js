const http = require('http');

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
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function runTests() {
    console.log("=== STARTING TICKET CREATION DYNAMIC METADATA DEFAULTS VERIFICATION ===");

    try {
        // Find an active project and its classification
        console.log("\n[Step 1] Fetching active classifications...");
        const classRes = await makeRequest('GET', '/api/classifications');
        if (classRes.status !== 200 || classRes.body.length === 0) {
            throw new Error("No active classifications found to test with.");
        }
        const testClass = classRes.body[0];
        console.log("Using test classification:", testClass);

        // Fetch users to get a valid employee ID
        console.log("\n[Step 2] Fetching active users...");
        const usersRes = await makeRequest('GET', '/api/users?role=admin');
        if (usersRes.status !== 200 || usersRes.body.length === 0) {
            throw new Error("No active users found to test with.");
        }
        const testUser = usersRes.body[0];
        console.log("Using test user:", testUser);

        // Test A: Create a ticket with ALL fields provided explicitly
        console.log("\n[Step 3] Creating ticket A with explicit values...");
        const ticketAPayload = {
            RaisedByID: testUser.EmpID,
            ProjectID: testClass.ProjectID,
            IssueCategory: testClass.Category,
            IssueSubCategory: testClass.SubCategory,
            Severity: 'Moderate',
            TicketType: testClass.TicketType,
            Description: "Test ticket A with explicit properties"
        };
        const ticketARes = await makeRequest('POST', '/api/tickets', ticketAPayload);
        console.log(`Status: ${ticketARes.status}`, ticketARes.body);
        if (ticketARes.status !== 201) {
            throw new Error(`Failed to create ticket A: expected status 201, got ${ticketARes.status}`);
        }

        // Test B: Create a ticket OMITTING Severity and TicketType (should use DB defaults)
        console.log("\n[Step 4] Creating ticket B with omitted/falsy Severity and TicketType (should resolve metadata defaults)...");
        const ticketBPayload = {
            RaisedByID: testUser.EmpID,
            ProjectID: testClass.ProjectID,
            IssueCategory: testClass.Category,
            IssueSubCategory: testClass.SubCategory,
            Description: "Test ticket B with omitted properties"
        };
        const ticketBRes = await makeRequest('POST', '/api/tickets', ticketBPayload);
        console.log(`Status: ${ticketBRes.status}`, ticketBRes.body);
        if (ticketBRes.status !== 201) {
            throw new Error(`Failed to create ticket B: expected status 201, got ${ticketBRes.status}`);
        }

        // Fetch tickets list to verify ticket B properties
        console.log("\n[Step 5] Retrieving all tickets to verify default mappings...");
        const ticketsListRes = await makeRequest('GET', `/api/tickets?role=admin&userId=${testUser.EmpID}`);
        if (ticketsListRes.status !== 200) {
            throw new Error(`Failed to fetch tickets list: status ${ticketsListRes.status}`);
        }
        
        // Find the newly created tickets in the list
        // Note: they are usually returned sorted or we can find by description
        const foundTicketA = ticketsListRes.body.find(t => t.Description === "Test ticket A with explicit properties");
        const foundTicketB = ticketsListRes.body.find(t => t.Description === "Test ticket B with omitted properties");

        if (!foundTicketA) {
            throw new Error("Ticket A not found in tickets list!");
        }
        if (!foundTicketB) {
            throw new Error("Ticket B not found in tickets list!");
        }

        console.log("\nTicket A details retrieved:");
        console.log(`- Status: ${foundTicketA.Status}`);
        console.log(`- Severity: ${foundTicketA.Severity}`);
        console.log(`- TicketType: ${foundTicketA.TicketType}`);

        console.log("\nTicket B details retrieved:");
        console.log(`- Status: ${foundTicketB.Status}`);
        console.log(`- Severity: ${foundTicketB.Severity}`);
        console.log(`- TicketType: ${foundTicketB.TicketType}`);

        // Verify ticket B has default Severity ("Basic" or whatever the database default is)
        // and default TicketType ("Service Request" or whatever classification default is)
        if (!foundTicketB.Severity) {
            throw new Error("Ticket B has no Severity resolved!");
        }
        if (!foundTicketB.Status) {
            throw new Error("Ticket B has no Status resolved!");
        }
        if (!foundTicketB.TicketType) {
            throw new Error("Ticket B has no TicketType resolved!");
        }

        console.log("\n✅ Ticket Creation and Metadata Defaults Verification Passed Successfully!");

    } catch (err) {
        console.error("\n❌ TESTS FAILED:", err.message);
        process.exit(1);
    }
}

runTests();
