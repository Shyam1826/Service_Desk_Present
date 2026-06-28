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
    
    // Seed Application
    const checkApp = await pool.request().query("SELECT ProjectID FROM MasterApplications WHERE ProjectName = 'SAP ERP Enterprise Support'");
    let projectId;
    if (checkApp.recordset.length === 0) {
        const ins = await pool.request().query(`
            INSERT INTO MasterApplications (ProjectName, Description, UnitID, DepartmentID, IsActive, ApplicationURL)
            OUTPUT INSERTED.ProjectID
            VALUES ('SAP ERP Enterprise Support', 'Enterprise SAP Support Workspace', 1, 1, 1, 'https://sap.example.com')
        `);
        projectId = ins.recordset[0].ProjectID;
        console.log('Seeded MasterApplication, ID:', projectId);
    } else {
        projectId = checkApp.recordset[0].ProjectID;
        console.log('MasterApplication already exists, ID:', projectId);
    }

    // Seed Classification
    const checkClass = await pool.request()
        .input('PID', sql.Int, projectId)
        .query("SELECT ClassificationID FROM TicketClassifications WHERE ProjectID = @PID AND Category = 'Software' AND SubCategory = 'OS Crash'");
    if (checkClass.recordset.length === 0) {
        await pool.request()
            .input('PID', sql.Int, projectId)
            .query(`
                INSERT INTO TicketClassifications (ProjectID, Category, SubCategory, Department, SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins)
                VALUES (@PID, 'Software', 'OS Crash', 'IT', 1440, 300, 120)
            `);
        console.log('Seeded TicketClassification');
    } else {
        console.log('TicketClassification already exists');
    }

    await sql.close();
}

main().catch(console.error);
