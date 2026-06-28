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
        
        const units = await pool.request().query("SELECT * FROM Units");
        console.log("Units:");
        console.table(units.recordset);

        const depts = await pool.request().query("SELECT * FROM Departments");
        console.log("Departments:");
        console.table(depts.recordset);

        const apps = await pool.request().query("SELECT TOP 20 ProjectID, ProjectName, UnitID, DepartmentID, ApplicationURL FROM MasterApplications");
        console.log("MasterApplications (Top 20):");
        console.table(apps.recordset);

        await sql.close();
    } catch (err) {
        console.error("Error:", err);
    }
}

main();
