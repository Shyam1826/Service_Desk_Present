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
        const result = await pool.request().query(`
            SELECT 
                t.name AS TableName,
                c.name AS ColumnName,
                cc.name AS ConstraintName,
                cc.definition AS ConstraintDefinition
            FROM sys.check_constraints cc
            INNER JOIN sys.tables t ON cc.parent_object_id = t.object_id
            LEFT JOIN sys.columns c ON cc.parent_object_id = c.object_id AND cc.parent_column_id = c.column_id
        `);
        console.log("All Check Constraints in DB:");
        console.table(result.recordset);
        await sql.close();
    } catch (err) {
        console.error("Error:", err);
    }
}

main();
