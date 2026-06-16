const fs = require('fs');
const path = require('path');
const sql = require('e:/shyam/Internship/Service_desk/node_modules/mssql');
require('e:/shyam/Internship/Service_desk/node_modules/dotenv').config({ path: 'e:/shyam/Internship/Service_desk/.env' });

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

async function runMigration() {
    try {
        const sqlFilePath = 'e:/shyam/Internship/Service_desk/database/setup-hierarchy.sql';
        const fileContent = fs.readFileSync(sqlFilePath, 'utf8');
        
        // Split by GO statements
        const queries = fileContent.split(/\r?\nGO\r?\n/i).map(q => q.trim()).filter(q => q.length > 0);
        
        console.log(`Parsed ${queries.length} statement blocks from setup-hierarchy.sql. Connecting to database...`);
        const pool = await sql.connect(dbConfig);
        console.log("Connected! Executing setup hierarchy queries...");
        
        for (let i = 0; i < queries.length; i++) {
            const query = queries[i];
            console.log(`\n--- Executing Block ${i+1}/${queries.length} ---`);
            console.log(query.substring(0, 150) + (query.length > 150 ? '...' : ''));
            
            await pool.request().query(query);
            console.log(`Block ${i+1} completed successfully.`);
        }
        
        console.log("\nSetup hierarchy migration completed successfully!");
        await pool.close();
    } catch (err) {
        console.error("Migration Failed:", err);
        process.exit(1);
    }
}

runMigration();
