const sql = require('mssql');
const dbConfig = {
    user: 'sa',
    password: 'DbPass@123',
    server: '127.0.0.1',
    database: 'ServiceDeskDB',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function main() {
    const pool = await sql.connect(dbConfig);
    const check = await pool.request().query("SELECT EmpID FROM Users WHERE EmpID = 'SYSTEM'");
    if (check.recordset.length === 0) {
        await pool.request().query(`
            INSERT INTO Users (EmpID, Name, Email, Department, Role, Password, IsActive)
            VALUES ('SYSTEM', 'System Engine', 'system@example.com', 'IT', 'Admin', 'SysPass123!', 1)
        `);
        console.log('Seeded SYSTEM user successfully');
    } else {
        console.log('SYSTEM user already exists');
    }
    await sql.close();
}

main().catch(console.error);
