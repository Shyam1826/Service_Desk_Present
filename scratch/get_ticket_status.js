require('dotenv').config();
const sql = require('mssql');

const config = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'DbPass@123',
    server: process.env.DB_SERVER || '127.0.0.1',
    database: process.env.DB_DATABASE || 'ServiceDeskDB',
    options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true'
    }
};

async function main() {
    try {
        const pool = await sql.connect(config);
        const result = await pool.request().query("SELECT DISTINCT Status FROM Tickets");
        console.log("Distinct ticket statuses:");
        console.table(result.recordset);

        const columns = await pool.request().query(`
            SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_NAME = 'Tickets'
        `);
        console.log("Tickets table columns:");
        console.table(columns.recordset);

        await sql.close();
    } catch (err) {
        console.error("Error:", err);
    }
}

main();
