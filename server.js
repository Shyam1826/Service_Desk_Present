require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sql = require('mssql');
const fs = require('fs');
const path = require('path');
const msal = require('@azure/msal-node');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const xlsx = require('xlsx');
const passport = require('passport');

const app = express();
const port = process.env.PORT || 5000;

// 🔍 Check if we are executing within an IIS Named Pipe infrastructure matrix
const isNamedPipe = typeof port === 'string' && port.startsWith('\\\\.\\pipe\\');

const server = http.createServer(app);

// Configure Socket.io safely for both Local Port routing and IIS Named Pipe boundaries
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST", "PUT"]
    },
    // Enforces fallback polling compatibility when static numbers are unavailable in iisnode
    transports: isNamedPipe ? ['polling'] : ['websocket', 'polling']
});

io.on('connection', (socket) => {
    socket.on('disconnect', () => {
    });
});

app.use(cors());
app.use(express.json());
app.use(passport.initialize());

const clientBuildPath = path.join(__dirname, 'client-build');
app.use(express.static(clientBuildPath));

const upload = multer({ storage: multer.memoryStorage() });

const logDir = path.join(__dirname, 'data');
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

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

async function writeDbAudit(empId, eventType, description) {
    try {
        const conn = await getDbConnection();
        let resolvedEmpId = empId;
        if (!resolvedEmpId || resolvedEmpId === 'SYSTEM') {
            resolvedEmpId = await getDefaultOperator(conn);
        }
        await conn.request()
            .input('EmpID', sql.NVarChar, resolvedEmpId)
            .input('EventType', sql.NVarChar, eventType)
            .input('ActionDescription', sql.NVarChar, description || '')
            .query("INSERT INTO AuditLogs (EmpID, EventType, ActionDescription, Timestamp) VALUES (@EmpID, @EventType, @ActionDescription, SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30'))");
    } catch (err) {
        console.error("Database audit logging failure:", err.message);
    }
}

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

const mockLogs = [];
function logSystemEvent(type, to, subject, body) {
    const localTime = new Date();
    const istTimeStr = localTime.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
    const log = {
        id: Date.now() + Math.random().toString(36).substring(2, 7),
        type: type,
        to: to,
        subject: subject,
        body: body,
        sentAt: new Date(istTimeStr).toISOString()
    };
    mockLogs.push(log);
    if (mockLogs.length > 200) {
        mockLogs.shift();
    }
    io.emit('telemetry_log', log);
    if (type === 'audit') {
        writeDbAudit(to, subject, body);
    }
    return log;
}

function sendMockEmail(to, subject, body) {
    return logSystemEvent('email', to, subject, body);
}

function getSystemTelemetryLogs(email, role) {
    if (!email || !role) {
        return mockLogs;
    }
    const cleanRole = role.trim().toLowerCase();
    if (cleanRole === 'admin' || cleanRole === 'administrator') {
        return mockLogs;
    }
    return mockLogs.filter(log =>
        log.to === email || log.to === 'admin.desk@example.com'
    );
}

function capitalizeWords(str) {
    if (!str) return '';
    return str
        .trim()
        .split(' ')
        .filter(word => word.length > 0)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
}

async function getDefaultOperator(connOrTx) {
    try {
        const req = new sql.Request(connOrTx);
        const res = await req.query("SELECT TOP 1 EmpID FROM Users WHERE LOWER(TRIM(Role)) = 'admin' AND IsActive = 1");
        if (res.recordset.length > 0) return res.recordset[0].EmpID;
        const res2 = await req.query("SELECT TOP 1 EmpID FROM Users WHERE IsActive = 1");
        if (res2.recordset.length > 0) return res2.recordset[0].EmpID;
        return 'SYSTEM';
    } catch (e) {
        return 'SYSTEM';
    }
}

async function getTicketClassificationsDefaults(connOrTx) {
    try {
        const req = new sql.Request(connOrTx);
        const res = await req.query(`
            SELECT COLUMN_NAME, COLUMN_DEFAULT 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'TicketClassifications' 
              AND COLUMN_NAME IN ('SLA_Basic_Mins', 'SLA_Moderate_Mins', 'SLA_Severe_Mins', 'TicketType')
        `);
        
        const defaults = {
            SLA_Basic_Mins: 1440,
            SLA_Moderate_Mins: 300,
            SLA_Severe_Mins: 120,
            TicketType: 'Service Request'
        };

        for (let row of res.recordset) {
            let val = row.COLUMN_DEFAULT;
            if (val) {
                val = val.replace(/[()']/g, '').trim();
                if (row.COLUMN_NAME.startsWith('SLA_')) {
                    const parsed = parseInt(val);
                    if (!isNaN(parsed)) {
                        defaults[row.COLUMN_NAME] = parsed;
                    }
                } else {
                    defaults[row.COLUMN_NAME] = val;
                }
            }
        }

        const checkRes = await req.query(`
            SELECT definition 
            FROM sys.check_constraints 
            WHERE parent_object_id = OBJECT_ID('TicketClassifications') 
              AND name = 'CK_TicketClassifications_TicketType'
        `);
        if (checkRes.recordset.length > 0) {
            const def = checkRes.recordset[0].definition;
            const match = def.match(/'([^']+)'/);
            if (match) {
                defaults.TicketType = match[1];
            }
        }

        return defaults;
    } catch (e) {
        return {
            SLA_Basic_Mins: 1440,
            SLA_Moderate_Mins: 300,
            SLA_Severe_Mins: 120,
            TicketType: 'Service Request'
        };
    }
}

async function getTicketsDefaults(connOrTx) {
    try {
        const req = new sql.Request(connOrTx);
        const res = await req.query(`
            SELECT COLUMN_NAME, COLUMN_DEFAULT 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'Tickets' 
              AND COLUMN_NAME IN ('Status', 'Severity')
        `);
        
        const defaults = {
            Status: 'start/accept',
            Severity: 'Basic'
        };

        for (let row of res.recordset) {
            let val = row.COLUMN_DEFAULT;
            if (val) {
                val = val.replace(/[()']/g, '').trim();
                defaults[row.COLUMN_NAME] = val;
            }
        }

        const checkRes = await req.query(`
            SELECT definition 
            FROM sys.check_constraints 
            WHERE parent_object_id = OBJECT_ID('Tickets') 
              AND name LIKE '%Severity%'
        `);
        if (checkRes.recordset.length > 0) {
            const def = checkRes.recordset[0].definition;
            const match = def.match(/'([^']+)'/);
            if (match) {
                defaults.Severity = match[1];
            }
        }

        return defaults;
    } catch (e) {
        return {
            Status: 'start/accept',
            Severity: 'Basic'
        };
    }
}

const msalConfig = {
    auth: {
        clientId: process.env.MSAL_CLIENT_ID || "00000000-0000-0000-0000-000000000000",
        authority: `https://login.microsoftonline.com/${process.env.MSAL_TENANT_ID || "common"}`
    }
};
const pca = new msal.PublicClientApplication(msalConfig);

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

let pool = null;
let migrated = false;

async function runMigrations(conn) {
    if (migrated) return;
    try {
        console.log("Running DB migrations for Units and Departments...");
        await conn.request().query(`
            IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Units' AND COLUMN_NAME = 'IsActive')
            BEGIN
                ALTER TABLE Units ADD IsActive INT DEFAULT 1;
            END
        `);
        await conn.request().query(`
            UPDATE Units SET IsActive = 1 WHERE IsActive IS NULL;
        `);
        
        await conn.request().query(`
            IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Departments' AND COLUMN_NAME = 'IsActive')
            BEGIN
                ALTER TABLE Departments ADD IsActive INT DEFAULT 1;
            END
        `);
        await conn.request().query(`
            UPDATE Departments SET IsActive = 1 WHERE IsActive IS NULL;
        `);
        migrated = true;
        console.log("DB migrations completed successfully.");
    } catch (err) {
        console.error("Migration error:", err.message);
    }
}

async function getDbConnection() {
    try {
        if (!pool) {
            pool = await sql.connect(dbConfig);
            await runMigrations(pool);
        }
        return pool;
    } catch (err) {
        pool = null;
        throw err;
    }
}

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

// 📦 Define and Register Helpers Context Object for Sub-Routers (Express Context Injection)
const helpers = {
    sql,
    io,
    upload,
    getDbConnection,
    writeDbAudit,
    writeSessionAudit,
    logSystemEvent,
    sendMockEmail,
    capitalizeWords,
    pca,
    getDefaultOperator,
    getTicketClassificationsDefaults,
    getTicketsDefaults,
    getSystemTelemetryLogs
};
app.set('helpers', helpers);

// =========================================================================
// 📂 Mount Sub-Routers with Exact Path Layout Alignments
// =========================================================================
app.use('/api/auth', require('./api/auth/login'));
app.use('/api/tickets', require('./api/tickets/index'));
app.use('/api/users', require('./api/users/index'));

// Dynamic Multi-Mounting Bindings ensure frontend endpoints resolve immediately 
app.use('/api', require('./api/infrastructure/index')); 
app.use('/api/infrastructure', require('./api/infrastructure/index')); 

app.use('/api', require('./api/classifications/index'));
app.use('/api/classifications', require('./api/classifications/index')); 

const slaWorkerInterval = setInterval(async () => {
    try {
        const conn = await getDbConnection();
        const checkQuery = await conn.request().query(`
            SELECT TicketID, RaisedByID, Description
            FROM Tickets
            WHERE Status != 'Closed'
            AND Status != 'On Hold'
            AND SLA_Breached = 0
            AND SLA_ResolutionDeadline <= SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30')
        `);
        if (checkQuery.recordset.length > 0) {
            const defaultOp = await getDefaultOperator(conn);
            for (let ticket of checkQuery.recordset) {
                await conn.request()
                    .input('TID', sql.Int, ticket.TicketID)
                    .query("UPDATE Tickets SET SLA_Breached = 1 WHERE TicketID = @TID");
                await writeDbAudit(defaultOp, 'SLA_BREACH', `Ticket #${ticket.TicketID} has breached its SLA resolution deadline!`);
                logSystemEvent('audit', defaultOp, 'SLA_BREACH', `Ticket #${ticket.TicketID} has breached its SLA resolution deadline!`);
                io.emit('ticket_raised_broadcast_event');
            }
        }
    } catch (err) {
        console.error("SLA Background Cron Worker Error:", err.message);
    }
}, 60000);

app.get('*', (req, res) => res.sendFile(path.join(clientBuildPath, 'index.html')));

// 🚀 Start core HTTP server instance by passing the raw port variable directly
server.listen(port, () => {
    if (isNamedPipe) {
        console.log(`Server executing on IIS Named Pipe: ${port}`);
    } else {
        console.log(`Server executing on port ${port}`);
    }
});

const cleanPortHook = async () => {
    console.log("\nReleasing system port sockets cleanly...");
    try {
        if (typeof slaWorkerInterval !== 'undefined' && slaWorkerInterval) {
            clearInterval(slaWorkerInterval);
            console.log("Cleared SLA Background Cron Worker interval.");
        }
        try {
            await sql.close();
            console.log("Database connection pool closed safely.");
        } catch (dbErr) {
            console.error("Error closing database connection pool:", dbErr.message);
        }
        if (typeof io !== 'undefined' && io) {
            io.close();
        }
        if (typeof server !== 'undefined' && server) {
            server.close(() => {
                console.log("Port unmapped cleanly.");
                process.exit(0);
            });
        } else {
            process.exit(0);
        }
    } catch (err) {
        console.error("Error during clean port release:", err);
        process.exit(1);
    }
    setTimeout(() => {
        console.log("Forcing port release exit...");
        process.exit(0);
    }, 1000);
};

process.on('SIGINT', cleanPortHook);
process.on('SIGTERM', cleanPortHook);
process.on('usr2', cleanPortHook);
process.on('SIGUSR2', cleanPortHook);