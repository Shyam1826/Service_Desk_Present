const express = require('express');
const router = express.Router();

router.get('/units', async (req, res) => {
    const { getDbConnection } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query("SELECT UnitID, UnitName, IsActive FROM Units ORDER BY UnitName ASC");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/units/toggle', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { UnitID } = req.body;
    if (!UnitID) {
        return res.status(400).json({ error: "UnitID is required." });
    }
    try {
        const conn = await getDbConnection();
        const transaction = new sql.Transaction(conn);
        await transaction.begin();
        try {
            await transaction.request()
                .input('UnitID', sql.Int, parseInt(UnitID))
                .query("UPDATE Units SET IsActive = CASE WHEN ISNULL(IsActive, 1) = 1 THEN 0 ELSE 1 END WHERE UnitID = @UnitID");
            await transaction.commit();
            const defaultOp = await getDefaultOperator(conn);
            io.emit('infrastructure_updated');
            await writeDbAudit(defaultOp, 'UNIT_TOGGLE', `Toggled active status of Unit ID: ${UnitID}`);
            res.json({ message: "Unit status toggled successfully." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/units', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { UnitName } = req.body;
    if (!UnitName || !UnitName.trim()) {
        return res.status(400).json({ error: "Unit location name is required." });
    }
    const cleanUnitName = UnitName.trim();
    try {
        const conn = await getDbConnection();
        const check = await conn.request()
            .input('UnitName', sql.NVarChar, cleanUnitName)
            .query("SELECT UnitID FROM Units WHERE LOWER(TRIM(UnitName)) = LOWER(TRIM(@UnitName))");
        if (check.recordset.length > 0) {
            return res.status(400).json({ error: "Unit location already exists." });
        }
        const insertRes = await conn.request()
            .input('UnitName', sql.NVarChar, cleanUnitName)
            .query("INSERT INTO Units (UnitName, IsActive) OUTPUT INSERTED.UnitID VALUES (@UnitName, 1)");
        const newUnitID = insertRes.recordset[0].UnitID;
        const defaultOp = await getDefaultOperator(conn);
        io.emit('infrastructure_updated');
        await writeDbAudit(defaultOp, 'UNIT_CREATION', `New location unit created: ${cleanUnitName}`);
        res.status(201).json({ message: "Unit location created successfully.", UnitID: newUnitID });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/departments', async (req, res) => {
    const { getDbConnection } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query("SELECT DepartmentID, DepartmentName, IsActive FROM Departments ORDER BY DepartmentName ASC");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/departments/toggle', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { DepartmentID } = req.body;
    if (!DepartmentID) {
        return res.status(400).json({ error: "DepartmentID is required." });
    }
    try {
        const conn = await getDbConnection();
        const transaction = new sql.Transaction(conn);
        await transaction.begin();
        try {
            await transaction.request()
                .input('DepartmentID', sql.Int, parseInt(DepartmentID))
                .query("UPDATE Departments SET IsActive = CASE WHEN ISNULL(IsActive, 1) = 1 THEN 0 ELSE 1 END WHERE DepartmentID = @DepartmentID");
            await transaction.commit();
            const defaultOp = await getDefaultOperator(conn);
            io.emit('infrastructure_updated');
            await writeDbAudit(defaultOp, 'DEPARTMENT_TOGGLE', `Toggled active status of Department ID: ${DepartmentID}`);
            res.json({ message: "Department status toggled successfully." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/departments', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { DepartmentName } = req.body;
    if (!DepartmentName || !DepartmentName.trim()) {
        return res.status(400).json({ error: "Department name is required." });
    }
    const cleanDeptName = DepartmentName.trim();
    try {
        const conn = await getDbConnection();
        const check = await conn.request()
            .input('DepartmentName', sql.NVarChar, cleanDeptName)
            .query("SELECT DepartmentID FROM Departments WHERE LOWER(TRIM(DepartmentName)) = LOWER(TRIM(@DepartmentName))");
        if (check.recordset.length > 0) {
            return res.status(400).json({ error: "Department already exists." });
        }
        const insertRes = await conn.request()
            .input('DepartmentName', sql.NVarChar, cleanDeptName)
            .query("INSERT INTO Departments (DepartmentName, IsActive) OUTPUT INSERTED.DepartmentID VALUES (@DepartmentName, 1)");
        const newDeptID = insertRes.recordset[0].DepartmentID;
        const defaultOp = await getDefaultOperator(conn);
        io.emit('infrastructure_updated');
        await writeDbAudit(defaultOp, 'DEPARTMENT_CREATION', `New department created: ${cleanDeptName}`);
        res.status(201).json({ message: "Department created successfully.", DepartmentID: newDeptID });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/audit-logs', async (req, res) => {
    const { getDbConnection } = req.app.get('helpers');
    const { role } = req.query;
    if (!role) {
        return res.status(403).json({ error: "Access Denied: Missing role parameter." });
    }
    const cleanRole = role.trim().toLowerCase();
    if (cleanRole !== 'admin' && cleanRole !== 'administrator') {
        return res.status(403).json({ error: "Access Denied: Admin authorization required." });
    }
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query(`
            SELECT a.AuditLogID, a.EmpID, a.EventType, a.ActionDescription,
            CONVERT(VARCHAR(25), a.Timestamp, 120) AS Timestamp,
            u.Name AS OperatorName
            FROM AuditLogs a
            LEFT JOIN Users u ON a.EmpID = u.EmpID
            ORDER BY a.Timestamp DESC
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch audit logs", details: err.message });
    }
});

router.get('/system/logs', (req, res) => {
    const { getSystemTelemetryLogs } = req.app.get('helpers');
    const { email, role } = req.query;
    res.json(getSystemTelemetryLogs(email, role));
});

module.exports = router;
