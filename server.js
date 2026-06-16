require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sql = require('mssql');
const fs = require('fs');
const path = require('path');
const msal = require('@azure/msal-node');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

// Initialize Socket.io Server instance with broad CORS channels
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST", "PUT"]
    }
});
const PORT = process.env.PORT || 5000;

io.on('connection', (socket) => {
    console.log(`Operator websocket channel established: ${socket.id}`);
    socket.on('disconnect', () => {
        console.log(`Operator websocket channel terminated: ${socket.id}`);
    });
});

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

const clientBuildPath = path.join(__dirname, 'client-build');
app.use(express.static(clientBuildPath));

// --- BACKEND AUTOMATIC FOLDER & FILE LOGGING ---
const logDir = path.join(__dirname, 'data');
if (!fs.existsSync(logDir)) {
    console.log(`Log directory not found. Automatically creating startup path: ${logDir}`);
    fs.mkdirSync(logDir, { recursive: true });
}

// Reusable timestamp generator: YYYY-MM-DD HH:mm:ss in IST
function getFormattedTimestamp() {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    });
    const parts = formatter.formatToParts(now);
    const getVal = (type) => parts.find(p => p.type === type).value;
    return `${getVal('year')}-${getVal('month')}-${getVal('day')} ${getVal('hour')}:${getVal('minute')}:${getVal('second')}`;
}

// File auditor writer
function writeSessionAudit(empId, action) {
    try {
        const timestamp = getFormattedTimestamp();
        const logLine = `[${timestamp}] - Operator: [${empId}] - Action: [${action}] - Session Status: SUCCESS\n`;
        const logPath = path.join(logDir, 'session_audit.txt');
        fs.appendFileSync(logPath, logLine);
    } catch (err) {
        console.error("Session audit file logging failure:", err.message);
    }
}

// In-memory mock logs (both email and audit logs for rich UI telemetry)
const mockLogs = [];
function logSystemEvent(type, to, subject, body) {
    const localTime = new Date();
    const istTimeStr = localTime.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
    const log = {
        id: Date.now() + Math.random().toString(36).substring(2, 7),
        type: type, // 'email' or 'audit'
        to: to,
        subject: subject,
        body: body,
        sentAt: new Date(istTimeStr).toISOString()
    };
    mockLogs.push(log);
    if (mockLogs.length > 200) {
        mockLogs.shift();
    }
    console.log(`\n=================== TELEMETRY EVENT START (${type.toUpperCase()}) ===================`);
    console.log(`Timestamp: ${log.sentAt}`);
    console.log(`Recipient: ${log.to}`);
    console.log(`Subject:   ${log.subject}`);
    console.log(`Body:\n${body}`);
    console.log(`==================== TELEMETRY EVENT END ====================\n`);
    
    // Broadcast live telemetry events immediately over WebSocket channels
    io.emit('telemetry_log', log);
    return log;
}

function sendMockEmail(to, subject, body) {
    return logSystemEvent('email', to, subject, body);
}

// Clean named function helper method without loose lambda arrows or broken elements
function capitalizeWords(str) {
    if (!str) return '';
    return str
        .trim()
        .split(' ')
        .filter(word => word.length > 0)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
}

// MSAL Node configuration
const msalConfig = {
    auth: {
        clientId: process.env.MSAL_CLIENT_ID || "00000000-0000-0000-0000-000000000000",
        authority: `https://login.microsoftonline.com/${process.env.MSAL_TENANT_ID || "common"}`
    }
};
const pca = new msal.PublicClientApplication(msalConfig);

// Database configuration
const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '1433'),
    database: process.env.DB_DATABASE || 'ServiceDeskDB',
    options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true'
    }
};

if (process.env.DB_PORT) {
    dbConfig.port = parseInt(process.env.DB_PORT);
}

let pool = null;

// Database connection helper
async function getDbConnection() {
    try {
        if (!pool) {
            console.log(`Connecting to database ${dbConfig.database} on ${dbConfig.server}:${dbConfig.port}...`);
            pool = await sql.connect(dbConfig);
            console.log("Database connected successfully!");
        }
        return pool;
    } catch (err) {
        console.error("Database connection failed. Ensure SQL Server is running.");
        pool = null;
        throw err;
    }
}

// Middleware to verify database connectivity
app.use(async (req, res, next) => {
    if (req.path === '/api/system/logs') {
        return next();
    }
    try {
        await getDbConnection();
        next();
    } catch (err) {
        res.status(503).json({
            error: "Database Offline",
            message: "Unable to connect to MSSQL.",
            details: err.message
        });
    }
});

// Endpoint: Fetch system logs mapped to role access privacy guidelines
app.get('/api/system/logs', (req, res) => {
    const { email, role } = req.query;
    if (!email || !role) {
        return res.json(mockLogs);
    }
    const cleanRole = role.trim().toLowerCase();
    if (cleanRole === 'admin' || cleanRole === 'administrator') {
        return res.json(mockLogs);
    }
    const clientFilteredLogs = mockLogs.filter(log => 
        log.to === email || log.to === 'admin.desk@example.com'
    );
    res.json(clientFilteredLogs);
});

// Endpoint: Operator Login
app.post('/api/auth/login', async (req, res) => {
    const { EmpID, Password } = req.body;
    if (!EmpID || !Password) {
        return res.status(400).json({ error: "Employee ID and Password are required." });
    }

    try {
        const conn = await getDbConnection();
        const userQuery = await conn.request()
            .input('EmpID', sql.NVarChar, EmpID)
            .query("SELECT EmpID, Name, Email, Department, Role, Password FROM Users WHERE (EmpID = @EmpID OR Email = @EmpID) AND IsActive = 1");

        if (userQuery.recordset.length > 0) {
            const user = userQuery.recordset[0];

            if (user.Password === Password) {
                await conn.request()
                    .input('EmpID', sql.NVarChar, user.EmpID)
                    .query("INSERT INTO AuditLogs (EmpID, EventType, Timestamp) VALUES (@EmpID, 'Login', SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30'))");

                writeSessionAudit(user.EmpID, 'Login');
                logSystemEvent('audit', 'SYSTEM', 'SESSION_LOGIN', `Traditional credentials session initiated for operator: ${user.Name} (${user.EmpID}). Role: ${user.Role}.`);

                const { Password: _, ...profile } = user;
                res.json(profile);
            } else {
                res.status(401).json({ error: "Invalid password credentials." });
            }
        } else {
            res.status(404).json({ error: "Employee ID / Email not registered or profile deactivated." });
        }
    } catch (err) {
        res.status(500).json({ error: "Authentication transactional fault", details: err.message });
    }
});

// --- MASTER UNITS AND DEPARTMENTS ENDPOINTS ---
app.get('/api/units', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query("SELECT UnitID, UnitName FROM Units ORDER BY UnitName ASC");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/departments', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query("SELECT DepartmentID, DepartmentName FROM Departments ORDER BY DepartmentName ASC");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- ADMIN USER MANAGEMENT ENDPOINTS ---
app.get('/api/users', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const usersResult = await conn.request().query("SELECT EmpID, Name, Email, Department, Role, IsActive FROM Users WHERE IsActive = 1 ORDER BY EmpID ASC");
        const unitsResult = await conn.request().query("SELECT EmpID, UnitID FROM UserUnits");
        const deptsResult = await conn.request().query("SELECT EmpID, DepartmentID FROM UserDepartments");
        const appsResult = await conn.request().query("SELECT EmpID, ProjectID FROM ApplicationTeams");

        const users = usersResult.recordset.map(user => {
            user.UnitIDs = unitsResult.recordset.filter(uu => uu.EmpID === user.EmpID).map(uu => uu.UnitID);
            user.DepartmentIDs = deptsResult.recordset.filter(ud => ud.EmpID === user.EmpID).map(ud => ud.DepartmentID);
            user.ProjectIDs = appsResult.recordset.filter(at => at.EmpID === user.EmpID).map(at => at.ProjectID);
            return user;
        });
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch operator listings", details: err.message });
    }
});

app.post('/api/users', async (req, res) => {
    const { EmpID, Name, Email, Department, Role, Password, UnitIDs, DepartmentIDs, ProjectIDs } = req.body;
    if (!EmpID || !Name || !Email || !Department || !Role || !Password) {
        return res.status(400).json({ error: "All fields are mandatory." });
    }
    try {
        const conn = await getDbConnection();
        const check = await conn.request().input('EmpID', sql.NVarChar, EmpID).query("SELECT EmpID FROM Users WHERE EmpID = @EmpID");
        if (check.recordset.length > 0) return res.status(409).json({ error: "Employee Profile ID already registered." });

        const transaction = new sql.Transaction(conn);
        await transaction.begin();

        try {
            await transaction.request()
                .input('EmpID', sql.NVarChar, EmpID)
                .input('Name', sql.NVarChar, Name)
                .input('Email', sql.NVarChar, Email)
                .input('Department', sql.NVarChar, Department)
                .input('Role', sql.NVarChar, Role)
                .input('Password', sql.NVarChar, Password)
                .query("INSERT INTO Users (EmpID, Name, Email, Department, Role, Password, IsActive) VALUES (@EmpID, @Name, @Email, @Department, @Role, @Password, 1)");

            if (Array.isArray(UnitIDs)) {
                for (let uid of UnitIDs) {
                    await transaction.request()
                        .input('EmpID', sql.NVarChar, EmpID)
                        .input('UnitID', sql.Int, parseInt(uid))
                        .query("INSERT INTO UserUnits (EmpID, UnitID) VALUES (@EmpID, @UnitID)");
                }
            }

            if (Array.isArray(DepartmentIDs)) {
                for (let did of DepartmentIDs) {
                    await transaction.request()
                        .input('EmpID', sql.NVarChar, EmpID)
                        .input('DepartmentID', sql.Int, parseInt(did))
                        .query("INSERT INTO UserDepartments (EmpID, DepartmentID) VALUES (@EmpID, @DepartmentID)");
                }
            }

            if (Array.isArray(ProjectIDs)) {
                for (let pid of ProjectIDs) {
                    await transaction.request()
                        .input('EmpID', sql.NVarChar, EmpID)
                        .input('ProjectID', sql.Int, parseInt(pid))
                        .input('Role', sql.NVarChar, Role)
                        .query("INSERT INTO ApplicationTeams (EmpID, ProjectID, TeamRole) VALUES (@EmpID, @ProjectID, @Role)");
                }
            }

            await transaction.commit();
            io.emit('user_team_updated');

            logSystemEvent('audit', 'SYSTEM', 'OPERATOR_CREATION', `Administrator created new user: ${Name} (${EmpID}) as Role: ${Role}.`);
            res.status(201).json({ message: "Operator profile created successfully." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/users/assign-teams', async (req, res) => {
    const { EmpID, Name, Email, Role, UnitIDs, DepartmentIDs, ProjectIDs } = req.body;
    if (!EmpID) {
        return res.status(400).json({ error: "Missing required EmpID parameter." });
    }

    try {
        const conn = await getDbConnection();
        const transaction = new sql.Transaction(conn);
        await transaction.begin();

        try {
            // Update basic details if sent
            if (Name && Email && Role) {
                await transaction.request()
                    .input('EmpID', sql.NVarChar, EmpID)
                    .input('Name', sql.NVarChar, Name)
                    .input('Email', sql.NVarChar, Email)
                    .input('Role', sql.NVarChar, Role)
                    .query("UPDATE Users SET Name = @Name, Email = @Email, Role = @Role WHERE EmpID = @EmpID");
            }

            // Clear mappings
            await transaction.request().input('EmpID', sql.NVarChar, EmpID).query("DELETE FROM UserUnits WHERE EmpID = @EmpID");
            await transaction.request().input('EmpID', sql.NVarChar, EmpID).query("DELETE FROM UserDepartments WHERE EmpID = @EmpID");
            await transaction.request().input('EmpID', sql.NVarChar, EmpID).query("DELETE FROM ApplicationTeams WHERE EmpID = @EmpID");

            // Re-insert mappings
            const activeRole = Role || 'Team Member';

            if (Array.isArray(UnitIDs)) {
                for (let uid of UnitIDs) {
                    await transaction.request()
                        .input('EmpID', sql.NVarChar, EmpID)
                        .input('UnitID', sql.Int, parseInt(uid))
                        .query("INSERT INTO UserUnits (EmpID, UnitID) VALUES (@EmpID, @UnitID)");
                }
            }

            if (Array.isArray(DepartmentIDs)) {
                for (let did of DepartmentIDs) {
                    await transaction.request()
                        .input('EmpID', sql.NVarChar, EmpID)
                        .input('DepartmentID', sql.Int, parseInt(did))
                        .query("INSERT INTO UserDepartments (EmpID, DepartmentID) VALUES (@EmpID, @DepartmentID)");
                }
            }

            if (Array.isArray(ProjectIDs)) {
                for (let pid of ProjectIDs) {
                    await transaction.request()
                        .input('EmpID', sql.NVarChar, EmpID)
                        .input('ProjectID', sql.Int, parseInt(pid))
                        .input('Role', sql.NVarChar, activeRole)
                        .query("INSERT INTO ApplicationTeams (EmpID, ProjectID, TeamRole) VALUES (@EmpID, @ProjectID, @Role)");
                }
            }

            await transaction.commit();
            io.emit('user_team_updated');
            logSystemEvent('audit', 'SYSTEM', 'STAFF_TEAM_MOBILITY', `Admin redistributed project mapping boundaries for Operator profile: ${EmpID}.`);
            res.json({ message: "Staff application assignment matrices successfully re-allocated." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: "Failed to rewrite system mobility teams configuration", details: err.message });
    }
});

app.get('/api/users/project-staff', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query("SELECT MappingID AS TeamID, ProjectID, EmpID, TeamRole FROM ApplicationTeams");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch project staff clearances", details: err.message });
    }
});

app.get('/api/users/engineers', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const result = await conn.request()
            .query("SELECT EmpID, Name, Email, Department FROM Users WHERE (Role = 'Team Member' OR Role = 'Support Engineer') AND IsActive = 1");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch engineers list", details: err.message });
    }
});

app.put('/api/users/:id/deactivate', async (req, res) => {
    try {
        const conn = await getDbConnection();
        await conn.request().input('EmpID', sql.NVarChar, req.params.id).query("UPDATE Users SET IsActive = 0 WHERE EmpID = @EmpID");
        io.emit('user_team_updated');
        res.json({ message: "Operator profile suspended." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/projects', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query(`
            SELECT p.ProjectID, p.ProjectName, p.Description, p.IsActive, 
                   p.UnitID, p.DepartmentID, u.UnitName, d.DepartmentName
            FROM MasterApplications p
            LEFT JOIN Units u ON p.UnitID = u.UnitID
            LEFT JOIN Departments d ON p.DepartmentID = d.DepartmentID
            WHERE p.IsActive = 1 
            ORDER BY p.ProjectName ASC
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch active master application list", details: err.message });
    }
});

app.post('/api/projects', async (req, res) => {
    const { ProjectName, Description, UnitID, DepartmentID } = req.body;
    try {
        const conn = await getDbConnection();
        await conn.request()
            .input('ProjectName', sql.NVarChar, ProjectName)
            .input('Description', sql.NVarChar, Description || '')
            .input('UnitID', sql.Int, UnitID ? parseInt(UnitID) : null)
            .input('DepartmentID', sql.Int, DepartmentID ? parseInt(DepartmentID) : null)
            .query("INSERT INTO MasterApplications (ProjectName, Description, UnitID, DepartmentID, IsActive) VALUES (@ProjectName, @Description, @UnitID, @DepartmentID, 1)");
        
        io.emit('application_created');
        res.status(201).json({ message: "Application workspace deployed successfully." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/classifications', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query(`
            SELECT ClassificationID, ProjectID, Category, SubCategory, SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins
            FROM TicketClassifications
        `);
        res.json(result.recordset);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/projects/append-classifications', async (req, res) => {
    const { ProjectID, Category, SubClassifications } = req.body;
    try {
        const conn = await getDbConnection();
        for (let sub of SubClassifications) {
            const subName = typeof sub === 'string' ? sub : sub.SubCategory;
            const basic = sub.SLA_Basic_Mins ? parseInt(sub.SLA_Basic_Mins) : 1440;
            const moderate = sub.SLA_Moderate_Mins ? parseInt(sub.SLA_Moderate_Mins) : 300;
            const severe = sub.SLA_Severe_Mins ? parseInt(sub.SLA_Severe_Mins) : 120;

            await conn.request()
                .input('ProjectID', sql.Int, parseInt(ProjectID))
                .input('Category', sql.NVarChar, Category)
                .input('SubCategory', sql.NVarChar, subName)
                .input('Basic', sql.Int, basic)
                .input('Moderate', sql.Int, moderate)
                .input('Severe', sql.Int, severe)
                .query(`
                    INSERT INTO TicketClassifications (ProjectID, Category, SubCategory, Department, SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins) 
                    VALUES (@ProjectID, @Category, @SubCategory, 'IT', @Basic, @Moderate, @Severe)
                `);
        }
        io.emit('classification_created');
        res.status(201).json({ message: "Custom classifications mapped successfully." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/tickets', async (req, res) => {
    const { RaisedByID, ProjectID, IssueCategory, IssueSubCategory, Severity, Description } = req.body;
    try {
        const conn = await getDbConnection();
        const userCheck = await conn.request().input('EmpID', sql.NVarChar, RaisedByID).query("SELECT Name, Email FROM Users WHERE EmpID = @EmpID OR Email = @EmpID");
        const userData = userCheck.recordset[0] || { Name: RaisedByID, Email: RaisedByID };

        const appCheck = await conn.request()
            .input('PID', sql.Int, parseInt(ProjectID))
            .query(`
                SELECT p.ProjectName, p.UnitID, p.DepartmentID, u.UnitName, d.DepartmentName
                FROM MasterApplications p
                LEFT JOIN Units u ON p.UnitID = u.UnitID
                LEFT JOIN Departments d ON p.DepartmentID = d.DepartmentID
                WHERE p.ProjectID = @PID
            `);
        
        if (appCheck.recordset.length === 0) {
            return res.status(400).json({ error: "Invalid Application selected." });
        }
        const appInfo = appCheck.recordset[0];

        const classCheck = await conn.request()
            .input('PID', sql.Int, parseInt(ProjectID))
            .input('Cat', sql.NVarChar, IssueCategory)
            .input('Sub', sql.NVarChar, IssueSubCategory)
            .query(`
                SELECT SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins 
                FROM TicketClassifications 
                WHERE ProjectID = @PID AND Category = @Cat AND SubCategory = @Sub
            `);
        
        let slaMins = 1440; // Default fallback: 24 hours
        if (classCheck.recordset.length > 0) {
            const classInfo = classCheck.recordset[0];
            const sev = (Severity || '').trim().toLowerCase();
            if (sev === 'basic') {
                slaMins = classInfo.SLA_Basic_Mins;
            } else if (sev === 'moderate') {
                slaMins = classInfo.SLA_Moderate_Mins;
            } else if (sev === 'severe') {
                slaMins = classInfo.SLA_Severe_Mins;
            }
        }

        const result = await conn.request()
            .input('UID', sql.NVarChar, RaisedByID)
            .input('PID', sql.Int, parseInt(ProjectID))
            .input('Unit', sql.NVarChar, appInfo.UnitName || 'Headquarters')
            .input('Dept', sql.NVarChar, appInfo.DepartmentName || 'IT Support')
            .input('UnitID', sql.Int, appInfo.UnitID || null)
            .input('DeptID', sql.Int, appInfo.DepartmentID || null)
            .input('Cat', sql.NVarChar, IssueCategory)
            .input('Sub', sql.NVarChar, IssueSubCategory)
            .input('Sev', sql.NVarChar, Severity)
            .input('Desc', sql.NVarChar, Description)
            .input('SlaMins', sql.Int, slaMins)
            .query(`
                DECLARE @CurrentIST DATETIME = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30');
                INSERT INTO Tickets (RaisedByID, ProjectID, Unit, Department, UnitID, DepartmentID, IssueCategory, IssueSubCategory, Severity, Description, Status, CreatedAt, SLA_ResolutionDeadline, SLA_Breached)
                OUTPUT INSERTED.TicketID, CONVERT(VARCHAR(25), INSERTED.CreatedAt, 120) AS CreatedAt, CONVERT(VARCHAR(25), INSERTED.SLA_ResolutionDeadline, 120) AS SLA_ResolutionDeadline
                VALUES (@UID, @PID, @Unit, @Dept, @UnitID, @DeptID, @Cat, @Sub, @Sev, @Desc, 'start/accept', @CurrentIST, DATEADD(MINUTE, @SlaMins, @CurrentIST), 0)
            `);

        const ticketID = result.recordset[0].TicketID;

        sendMockEmail(
            userData.Email, 
            `DISPATCH ALERT: Ticket #${ticketID} Deployed`, 
            `Hello ${userData.Name},\n\nYour help desk service request ticket #${ticketID} has been successfully registered for [${appInfo.ProjectName}]. Operational Category path: ${IssueCategory} / ${IssueSubCategory}.`
        );

        io.emit('ticket_raised_broadcast_event');
        res.status(201).json({ message: "Ticket dispatched successfully." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Role definition strings filtering for ticket queue
app.get('/api/tickets', async (req, res) => {
    const roleParam = req.query.role || req.query.Role;
    const userIdParam = req.query.userId || req.query.UserId || req.query.userid;

    const getQueryParamString = (param) => {
        if (!param) return '';
        if (Array.isArray(param)) return String(param[0]).trim();
        return String(param).trim();
    };

    const sanitizedRole = getQueryParamString(roleParam);
    const sanitizedUserId = getQueryParamString(userIdParam);

    if (!sanitizedRole || !sanitizedUserId) {
        return res.status(400).json({ error: "Session parameters required" });
    }

    try {
        const conn = await getDbConnection();
        const request = conn.request().input('UID', sql.NVarChar, sanitizedUserId);

        let query = `
            SELECT t.TicketID, t.RaisedByID, t.AssignedToID, t.ProjectID, t.Department, t.Unit, t.UnitID, t.DepartmentID,
                   t.IssueCategory, t.IssueSubCategory, t.Description, t.Severity, t.Status, t.SLA_Breached, t.AssignedByID, t.AcceptedByID,
                   CONVERT(VARCHAR(25), t.CreatedAt, 120) AS CreatedAt, 
                   CONVERT(VARCHAR(25), t.SLA_ResolutionDeadline, 120) AS SLA_ResolutionDeadline,
                   CONVERT(VARCHAR(25), t.AssignedAt, 120) AS AssignedAt,
                   CONVERT(VARCHAR(25), t.ClosedAt, 120) AS ClosedAt,
                   p.ProjectName AS ApplicationTool, 
                   ISNULL(u_raised.Name, t.RaisedByID) AS RaisedByName, 
                   ISNULL(u_raised.Email, t.RaisedByID) AS RaisedByEmail,
                   u_assigned.Name AS AssignedToName, u_assigned.Email AS AssignedToEmail,
                   u_assigned_by.Name AS AssignedByName, u_closed_by.Name AS ClosedByName
            FROM Tickets t
            INNER JOIN MasterApplications p ON t.ProjectID = p.ProjectID
            LEFT JOIN Users u_raised ON (t.RaisedByID = u_raised.EmpID OR t.RaisedByID = u_raised.Email)
            LEFT JOIN Users u_assigned ON t.AssignedToID = u_assigned.EmpID
            LEFT JOIN Users u_assigned_by ON t.AssignedByID = u_assigned_by.EmpID
            LEFT JOIN Users u_closed_by ON t.ClosedByID = u_closed_by.EmpID
            WHERE 1=1
        `;

        const normalizedRole = sanitizedRole.toLowerCase();
        if (normalizedRole === 'user') {
            query += " AND (LOWER(TRIM(t.RaisedByID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(u_raised.Email)) = LOWER(TRIM(@UID)))";
        } else if (normalizedRole === 'team member' || normalizedRole === 'support engineer' || normalizedRole === 'engineer') {
            query += " AND t.ProjectID IN (SELECT ProjectID FROM ApplicationTeams WHERE LOWER(TRIM(EmpID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(EmpID)) = (SELECT LOWER(TRIM(EmpID)) FROM Users WHERE Email = @UID))";
        } else if (normalizedRole === 'application support manager' || normalizedRole === 'team leader' || normalizedRole === 'manager') {
            query += " AND t.ProjectID IN (SELECT ProjectID FROM ApplicationTeams WHERE LOWER(TRIM(EmpID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(EmpID)) = (SELECT LOWER(TRIM(EmpID)) FROM Users WHERE Email = @UID))";
        } else if (normalizedRole === 'admin' || normalizedRole === 'administrator') {
            // Admin sees globally
        } else {
            query += " AND 1=0";
        }

        query += " ORDER BY t.CreatedAt DESC";
        const result = await request.query(query);
        res.json(result.recordset);
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// Dynamic Scoped Assignees for a Ticket
app.get('/api/tickets/:id/eligible-assignees', async (req, res) => {
    try {
        const conn = await getDbConnection();
        const tRes = await conn.request()
            .input('TID', sql.Int, parseInt(req.params.id))
            .query("SELECT ProjectID, UnitID, Unit FROM Tickets WHERE TicketID = @TID");
        if (tRes.recordset.length === 0) {
            return res.status(404).json({ error: "Ticket not found." });
        }
        const { ProjectID, UnitID, Unit } = tRes.recordset[0];
        const result = await conn.request()
            .input('ProjectID', sql.Int, ProjectID)
            .input('UnitID', sql.Int, UnitID || 0)
            .input('UnitText', sql.NVarChar, Unit || '')
            .query(`
                SELECT DISTINCT u.EmpID, u.Name, u.Email 
                FROM Users u
                INNER JOIN ApplicationTeams at ON u.EmpID = at.EmpID
                INNER JOIN UserUnits uu ON u.EmpID = uu.EmpID
                INNER JOIN Units un ON uu.UnitID = un.UnitID
                WHERE at.ProjectID = @ProjectID
                  AND (uu.UnitID = @UnitID OR un.UnitName = @UnitText)
                  AND (LOWER(TRIM(u.Role)) = 'team member' OR LOWER(TRIM(u.Role)) = 'support engineer')
                  AND u.IsActive = 1
            `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/tickets/:id', async (req, res) => {
    const ticketId = req.params.id;
    const { Status, AssignedToID, OperatorID, transition } = req.body;
    const opCheckId = OperatorID || null;
    const assignedToId = AssignedToID || null;

    try {
        const conn = await getDbConnection();
        const trackingQuery = await conn.request().input('TID', sql.Int, ticketId).query(`
            SELECT t.TicketID, ISNULL(u.Email, t.RaisedByID) AS Email, ISNULL(u.Name, t.RaisedByID) AS Name, p.ProjectName 
            FROM Tickets t
            LEFT JOIN Users u ON (t.RaisedByID = u.EmpID OR t.RaisedByID = u.Email)
            INNER JOIN MasterApplications p ON t.ProjectID = p.ProjectID
            WHERE t.TicketID = @TID
        `);
        const ticketMeta = trackingQuery.recordset[0];

        if (transition === 'claim') {
            await conn.request()
                .input('TID', sql.Int, ticketId).input('OpID', sql.NVarChar, opCheckId)
                .query("UPDATE Tickets SET Status = 'In Progress', AssignedToID = @OpID, AssignedByID = @OpID, AssignedAt = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30') WHERE TicketID = @TID");
            
            sendMockEmail(ticketMeta.Email, `TASK CLAIM ALERT: Ticket #${ticketId} Processing`, `Hello ${ticketMeta.Name},\n\nYour support ticket #${ticketId} has been accepted by team member: ${opCheckId}.`);
        } else if (Status === 'Closed') {
            await conn.request()
                .input('TID', sql.Int, ticketId).input('OpID', sql.NVarChar, opCheckId)
                .query("UPDATE Tickets SET Status = 'Closed', ClosedByID = @OpID, ClosedAt = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30') WHERE TicketID = @TID");
            
            sendMockEmail(ticketMeta.Email, `RESOLUTION COMPLETED: Ticket #${ticketId} Finalized`, `Hello ${ticketMeta.Name},\n\nYour support ticket #${ticketId} has been resolved and closed.`);
        } else if (assignedToId) {
            await conn.request()
                .input('TID', sql.Int, ticketId).input('EngID', sql.NVarChar, assignedToId).input('OpID', sql.NVarChar, opCheckId)
                .query("UPDATE Tickets SET AssignedToID = @EngID, AssignedByID = @OpID, AssignedAt = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30') WHERE TicketID = @TID");
            
            const engQuery = await conn.request().input('EngID', sql.NVarChar, assignedToId).query("SELECT Email, Name FROM Users WHERE EmpID = @EngID");
            if(engQuery.recordset.length > 0) {
                sendMockEmail(engQuery.recordset[0].Email, `QUEUE TASK ASSIGNED: Ticket #${ticketId}`, `Hello ${engQuery.recordset[0].Name},\n\nYou have been assigned ticket #${ticketId}.`);
            }
        }

        io.emit('ticket_raised_broadcast_event'); 
        res.json({ message: "Ticket processed." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- SLA BACKGROUND CRON WORKER ---
// Run a clean check every 60 seconds (1 minute boundary) to update SLA breach logs
setInterval(async () => {
    try {
        const conn = await getDbConnection();
        // Find all active, un-breached tickets where deadline has passed
        const checkQuery = await conn.request().query(`
            SELECT TicketID, RaisedByID, Description 
            FROM Tickets 
            WHERE Status != 'Closed' 
              AND SLA_Breached = 0 
              AND SLA_ResolutionDeadline <= SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30')
        `);
        for (let ticket of checkQuery.recordset) {
            await conn.request()
                .input('TID', sql.Int, ticket.TicketID)
                .query("UPDATE Tickets SET SLA_Breached = 1 WHERE TicketID = @TID");
            
            // Log telemetry event and emit
            logSystemEvent('audit', 'SYSTEM', 'SLA_BREACH', `Ticket #${ticket.TicketID} has breached its SLA resolution deadline!`);
            io.emit('ticket_raised_broadcast_event'); // broadcast update to all frontends
        }
    } catch (err) {
        console.error("SLA Background Cron Worker Error:", err.message);
    }
}, 60000);

app.get('*', (req, res) => res.sendFile(path.join(clientBuildPath, 'index.html')));
server.listen(PORT, () => console.log(`Unified Service Desk Engine running on port ${PORT}`));