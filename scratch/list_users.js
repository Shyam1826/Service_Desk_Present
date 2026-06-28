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
        const result = await pool.request().query("SELECT EmpID, Name, Email, Role, Password FROM Users");
        console.log("Users in Database:");
        console.table(result.recordset);
        await sql.close();
    } catch (err) {
        console.error("Error:", err);
    }
}

main();
