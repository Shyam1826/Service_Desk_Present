require('dotenv').config();
const sql = require('mssql');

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

async function main() {
    try {
        console.log("Connecting to database...");
        const pool = await sql.connect(dbConfig);
        console.log("Connected! Running migration queries...");

        console.log("1. Adding TicketType column to TicketClassifications if missing...");
        await pool.request().query(`
            IF NOT EXISTS (
                SELECT 1 FROM sys.columns 
                WHERE object_id = OBJECT_ID('TicketClassifications') AND name = 'TicketType'
            )
            BEGIN
                ALTER TABLE TicketClassifications 
                ADD TicketType NVARCHAR(50) NOT NULL DEFAULT 'Service Request';
            END
        `);

        console.log("2. Dropping old check constraint CK_TicketClassifications_TicketType if exists...");
        await pool.request().query(`
            IF EXISTS (
                SELECT 1 FROM sys.check_constraints 
                WHERE parent_object_id = OBJECT_ID('TicketClassifications') AND name = 'CK_TicketClassifications_TicketType'
            )
            BEGIN
                ALTER TABLE TicketClassifications 
                DROP CONSTRAINT CK_TicketClassifications_TicketType;
            END
        `);

        console.log("3. Converting legacy 'Incident' classifications to 'Incident Request'...");
        await pool.request().query(`
            UPDATE TicketClassifications
            SET TicketType = 'Incident Request'
            WHERE TicketType = 'Incident';
        `);

        console.log("4. Creating new check constraint CK_TicketClassifications_TicketType...");
        await pool.request().query(`
            IF NOT EXISTS (
                SELECT 1 FROM sys.check_constraints 
                WHERE parent_object_id = OBJECT_ID('TicketClassifications') AND name = 'CK_TicketClassifications_TicketType'
            )
            BEGIN
                ALTER TABLE TicketClassifications 
                ADD CONSTRAINT CK_TicketClassifications_TicketType CHECK (TicketType IN ('Incident Request', 'Service Request'));
            END
        `);

        console.log("Migration executed successfully!");
        await sql.close();
    } catch (err) {
        console.error("Migration failed:", err.message);
        process.exit(1);
    }
}

main();
