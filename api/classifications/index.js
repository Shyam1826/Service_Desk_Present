const express = require('express');
const xlsx = require('xlsx');
const router = express.Router();

router.get('/projects', async (req, res) => {
    const { getDbConnection } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query(`
            SELECT p.ProjectID, p.ProjectName, p.Description, p.IsActive,
            p.UnitID, p.DepartmentID, u.UnitName, d.DepartmentName, p.ApplicationURL
            FROM MasterApplications p
            INNER JOIN Units u ON p.UnitID = u.UnitID
            INNER JOIN Departments d ON p.DepartmentID = d.DepartmentID
            ORDER BY p.ProjectName ASC
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch master application list", details: err.message });
    }
});

router.post('/projects', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { ProjectName, Description, UnitID, DepartmentID, ApplicationURL, OperatorID } = req.body;
    try {
        const conn = await getDbConnection();
        await conn.request()
            .input('ProjectName', sql.NVarChar, ProjectName)
            .input('Description', sql.NVarChar, Description || '')
            .input('UnitID', sql.Int, UnitID ? parseInt(UnitID) : null)
            .input('DepartmentID', sql.Int, DepartmentID ? parseInt(DepartmentID) : null)
            .input('ApplicationURL', sql.NVarChar, ApplicationURL || null)
            .query("INSERT INTO MasterApplications (ProjectName, Description, UnitID, DepartmentID, IsActive, ApplicationURL) VALUES (@ProjectName, @Description, @UnitID, @DepartmentID, 1, @ApplicationURL)");
        const defaultOp = await getDefaultOperator(conn);
        const opCheckId = OperatorID || defaultOp;
        io.emit('application_created');
        await writeDbAudit(opCheckId, 'APPLICATION_CREATED', `Admin created application profile: ${ProjectName}`);
        res.status(201).json({ message: "Application workspace deployed successfully." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/projects/:id', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        await conn.request()
            .input('ProjectID', sql.Int, parseInt(req.params.id))
            .query("UPDATE MasterApplications SET IsActive = 0 WHERE ProjectID = @ProjectID");
        const defaultOp = await getDefaultOperator(conn);
        io.emit('application_created');
        await writeDbAudit(defaultOp, 'APPLICATION_DEACTIVATION', `Soft-deactivated application profile ID: ${req.params.id}`);
        res.json({ message: "Application workspace soft-deactivated successfully." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/projects/toggle', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { ProjectID } = req.body;
    if (!ProjectID) {
        return res.status(400).json({ error: "ProjectID is required." });
    }
    try {
        const conn = await getDbConnection();
        const transaction = new sql.Transaction(conn);
        await transaction.begin();
        try {
            await transaction.request()
                .input('ProjectID', sql.Int, parseInt(ProjectID))
                .query("UPDATE MasterApplications SET IsActive = CASE WHEN ISNULL(IsActive, 1) = 1 THEN 0 ELSE 1 END WHERE ProjectID = @ProjectID");
            await transaction.commit();
            const defaultOp = await getDefaultOperator(conn);
            io.emit('application_created');
            await writeDbAudit(defaultOp, 'APPLICATION_TOGGLE', `Toggled active status of Project ID: ${ProjectID}`);
            res.json({ message: "Application status toggled successfully." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/projects/:id', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { ProjectName, ApplicationURL, UnitID, DepartmentID, Description, OperatorID } = req.body;
    try {
        const conn = await getDbConnection();
        await conn.request()
            .input('ProjectID', sql.Int, parseInt(req.params.id))
            .input('ProjectName', sql.NVarChar, ProjectName)
            .input('ApplicationURL', sql.NVarChar, ApplicationURL || null)
            .input('UnitID', sql.Int, UnitID ? parseInt(UnitID) : null)
            .input('DepartmentID', sql.Int, DepartmentID ? parseInt(DepartmentID) : null)
            .input('Description', sql.NVarChar, Description || '')
            .query(`
                UPDATE MasterApplications
                SET ProjectName = @ProjectName,
                ApplicationURL = @ApplicationURL,
                UnitID = @UnitID,
                DepartmentID = @DepartmentID,
                Description = @Description
                WHERE ProjectID = @ProjectID
            `);
        const defaultOp = await getDefaultOperator(conn);
        const opCheckId = OperatorID || defaultOp;
        io.emit('application_created');
        await writeDbAudit(opCheckId, 'APPLICATION_UPDATED', `Admin updated application profile: ${ProjectName}`);
        res.json({ message: "Application profile updated successfully." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/classifications', async (req, res) => {
    const { getDbConnection } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query(`
            SELECT ClassificationID, ProjectID, Category, SubCategory, SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins, TicketType, IsActive
            FROM TicketClassifications
        `);
        res.json(result.recordset);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/projects/append-classifications', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, getTicketClassificationsDefaults, writeDbAudit, io } = req.app.get('helpers');
    const { ProjectID, Category, SubClassifications, TicketType, OperatorID } = req.body;
    const conn = await getDbConnection();
    const transaction = new sql.Transaction(conn);
    let transactionStarted = false;
    try {
        await transaction.begin();
        transactionStarted = true;

        const defaultOp = await getDefaultOperator(transaction);
        const opCheckId = OperatorID || defaultOp;
        
        const defaults = await getTicketClassificationsDefaults(transaction);
        const resolvedTicketType = TicketType || defaults.TicketType;

        const appQuery = await new sql.Request(transaction)
            .input('PID', sql.Int, parseInt(ProjectID))
            .query(`
                SELECT p.ProjectName, d.DepartmentName 
                FROM MasterApplications p
                INNER JOIN Departments d ON p.DepartmentID = d.DepartmentID
                WHERE p.ProjectID = @PID
            `);

        if (appQuery.recordset.length === 0) {
            throw new Error("Application workspace project has no dynamic department mapping or does not exist.");
        }

        const { ProjectName, DepartmentName } = appQuery.recordset[0];
        const appName = ProjectName || 'Unknown';
        let deptName = DepartmentName;
        if (!deptName) {
            const deptRes = await new sql.Request(transaction).query("SELECT TOP 1 DepartmentName FROM Departments");
            deptName = deptRes.recordset[0]?.DepartmentName || 'IT';
        }

        for (let sub of SubClassifications) {
            const subName = typeof sub === 'string' ? sub : sub.SubCategory;
            const basic = sub.SLA_Basic_Mins ? parseInt(sub.SLA_Basic_Mins) : defaults.SLA_Basic_Mins;
            const moderate = sub.SLA_Moderate_Mins ? parseInt(sub.SLA_Moderate_Mins) : defaults.SLA_Moderate_Mins;
            const severe = sub.SLA_Severe_Mins ? parseInt(sub.SLA_Severe_Mins) : defaults.SLA_Severe_Mins;

            await new sql.Request(transaction)
                .input('ProjectID', sql.Int, parseInt(ProjectID))
                .input('Category', sql.NVarChar, Category)
                .input('SubCategory', sql.NVarChar, subName)
                .input('Department', sql.NVarChar, deptName)
                .input('Basic', sql.Int, basic)
                .input('Moderate', sql.Int, moderate)
                .input('Severe', sql.Int, severe)
                .input('TicketType', sql.NVarChar, resolvedTicketType)
                .query(`
                    INSERT INTO TicketClassifications (ProjectID, Category, SubCategory, Department, SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins, IsActive, TicketType)
                    VALUES (@ProjectID, @Category, @SubCategory, @Department, @Basic, @Moderate, @Severe, 1, @TicketType)
                `);
        }

        await transaction.commit();
        transactionStarted = false;

        io.emit('classification_created');
        await writeDbAudit(opCheckId, 'CLASSIFICATION_CREATED', `Admin added classification mapping under app: ${appName}`);
        res.status(201).json({ message: "Custom classifications mapped successfully." });
    } catch (err) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackErr) {
                console.error("Append classifications rollback failed:", rollbackErr);
            }
        }
        res.status(500).json({ error: err.message });
    }
});

router.delete('/:id', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        await conn.request()
            .input('ClassificationID', sql.Int, parseInt(req.params.id))
            .query("UPDATE TicketClassifications SET IsActive = CASE WHEN ISNULL(IsActive, 1) = 1 THEN 0 ELSE 1 END WHERE ClassificationID = @ClassificationID");
        const defaultOp = await getDefaultOperator(conn);
        io.emit('classification_created');
        await writeDbAudit(defaultOp, 'CLASSIFICATION_DEACTIVATION', `Toggled active status of classification ID: ${req.params.id}`);
        res.json({ message: "Classification mapping status toggled successfully." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/:id', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { TicketType, Category, SubCategory, SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins, OperatorID } = req.body;
    try {
        const conn = await getDbConnection();
        const appQuery = await conn.request()
            .input('ClassificationID', sql.Int, parseInt(req.params.id))
            .query("SELECT p.ProjectName FROM TicketClassifications c JOIN MasterApplications p ON c.ProjectID = p.ProjectID WHERE c.ClassificationID = @ClassificationID");
        const appName = appQuery.recordset[0]?.ProjectName || 'Unknown App';
        await conn.request()
            .input('ClassificationID', sql.Int, parseInt(req.params.id))
            .input('TicketType', sql.NVarChar, TicketType)
            .input('Category', sql.NVarChar, Category)
            .input('SubCategory', sql.NVarChar, SubCategory)
            .input('SLA_Basic_Mins', sql.Int, parseInt(SLA_Basic_Mins))
            .input('SLA_Moderate_Mins', sql.Int, parseInt(SLA_Moderate_Mins))
            .input('SLA_Severe_Mins', sql.Int, parseInt(SLA_Severe_Mins))
            .query(`
                UPDATE TicketClassifications
                SET TicketType = @TicketType,
                Category = @Category,
                SubCategory = @SubCategory,
                SLA_Basic_Mins = @SLA_Basic_Mins,
                SLA_Moderate_Mins = @SLA_Moderate_Mins,
                SLA_Severe_Mins = @SLA_Severe_Mins
                WHERE ClassificationID = @ClassificationID
            `);
        const defaultOp = await getDefaultOperator(conn);
        const opCheckId = OperatorID || defaultOp;
        io.emit('classification_created');
        await writeDbAudit(opCheckId, 'CLASSIFICATION_UPDATED', `Admin updated classification mapping under app: ${appName}`);
        res.json({ message: "Classification mapping updated successfully." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/download-template', (req, res) => {
    try {
        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.aoa_to_sheet([
            ['Unit/Location', 'Department', 'Application Name', 'Description','Application URL', 'Ticket Type', 'Category', 'SubCategory', 'SLA Basic (Mins)', 'SLA Moderate (Mins)', 'SLA Severe (Mins)']
        ]);
        xlsx.utils.book_append_sheet(wb, ws, "ClassificationsTemplate");
        const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=SLA_Classifications_Template.xlsx');
        res.send(buffer);
    } catch (err) {
        res.status(500).json({ error: "Failed to generate Excel template file buffer", details: err.message });
    }
});

router.post('/bulk-import', (req, res, next) => {
    const { upload } = req.app.get('helpers');
    upload.single('file')(req, res, next);
}, async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "Excel file upload payload is missing." });
    }
    const { getDbConnection, sql, getDefaultOperator, getTicketClassificationsDefaults, writeDbAudit, io } = req.app.get('helpers');
    const conn = await getDbConnection();
    const transaction = new sql.Transaction(conn);
    let transactionStarted = false;
    let newApplicationsCreated = 0;
    try {
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rows = xlsx.utils.sheet_to_json(worksheet);

        const unitCache = new Map();
        const unitsRes = await conn.request().query("SELECT UnitID, UnitName FROM Units");
        for (let u of unitsRes.recordset) {
            if (u.UnitName) {
                unitCache.set(u.UnitName.toLowerCase().trim(), u.UnitID);
            }
        }

        const deptCache = new Map();
        const deptsRes = await conn.request().query("SELECT DepartmentID, DepartmentName FROM Departments");
        for (let d of deptsRes.recordset) {
            if (d.DepartmentName) {
                deptCache.set(d.DepartmentName.toLowerCase().trim(), d.DepartmentID);
            }
        }

        const appCache = new Map();
        const appsRes = await conn.request().query("SELECT ProjectID, ProjectName FROM MasterApplications");
        for (let app of appsRes.recordset) {
            if (app.ProjectName) {
                appCache.set(app.ProjectName.toLowerCase().trim(), app.ProjectID);
            }
        }

        const existingClassifications = new Set();
        const classRes = await conn.request().query("SELECT ProjectID, Category, SubCategory, TicketType FROM TicketClassifications WHERE IsActive = 1");
        for (let c of classRes.recordset) {
            existingClassifications.add(`${c.ProjectID}|${c.TicketType}|${c.Category.toLowerCase().trim()}|${c.SubCategory.toLowerCase().trim()}`);
        }

        await transaction.begin();
        transactionStarted = true;

        const defaults = await getTicketClassificationsDefaults(transaction);
        const defaultOp = await getDefaultOperator(transaction);

        let insertedCount = 0;

        for (let row of rows) {
            const unitStr = row["Unit/Location"] !== undefined && row["Unit/Location"] !== null ? String(row["Unit/Location"]).trim() : '';
            const deptStr = row["Department"] !== undefined && row["Department"] !== null ? String(row["Department"]).trim() : '';
            const appName = row["Application Name"] !== undefined && row["Application Name"] !== null ? String(row["Application Name"]).trim() : '';
            
            const appURL = (
                row["Application URL"] || 
                row["ApplicationURL"] || 
                row["url"] || 
                row["URL"] || 
                ''
            ).toString().trim();

            const appDescription = (
                row["Description"] || 
                row["Description Details"] || 
                row["description"] || 
                row["DescriptionDetails"] || 
                ''
            ).toString().trim();

            const ticketType = row["Ticket Type"] !== undefined && row["Ticket Type"] !== null ? String(row["Ticket Type"]).trim() : '';
            const category = row["Category"] !== undefined && row["Category"] !== null ? String(row["Category"]).trim() : '';
            const subCategory = row["SubCategory"] !== undefined && row["SubCategory"] !== null ? String(row["SubCategory"]).trim() : '';

            const basic = row["SLA Basic (Mins)"];
            const moderate = row["SLA Moderate (Mins)"];
            const severe = row["SLA Severe (Mins)"];

            if (!unitStr || !deptStr || !appName || !category || !subCategory) {
                continue;
            }

            const unitKey = unitStr.toLowerCase();
            let resolvedUnitId = unitCache.get(unitKey);
            if (!resolvedUnitId) {
                const checkReq = new sql.Request(transaction);
                const checkRes = await checkReq
                    .input('UnitName', sql.NVarChar, unitStr)
                    .query("SELECT UnitID FROM Units WHERE LOWER(TRIM(UnitName)) = LOWER(TRIM(@UnitName))");
                if (checkRes.recordset.length > 0) {
                    resolvedUnitId = checkRes.recordset[0].UnitID;
                } else {
                    const insertReq = new sql.Request(transaction);
                    const insertRes = await insertReq
                        .input('UnitName', sql.NVarChar, unitStr)
                        .query("INSERT INTO Units (UnitName) OUTPUT INSERTED.UnitID VALUES (@UnitName)");
                    resolvedUnitId = insertRes.recordset[0].UnitID;
                }
                unitCache.set(unitKey, resolvedUnitId);
            }

            const deptKey = deptStr.toLowerCase();
            let resolvedDeptId = deptCache.get(deptKey);
            if (!resolvedDeptId) {
                const checkReq = new sql.Request(transaction);
                const checkRes = await checkReq
                    .input('DepartmentName', sql.NVarChar, deptStr)
                    .query("SELECT DepartmentID FROM Departments WHERE LOWER(TRIM(DepartmentName)) = LOWER(TRIM(@DepartmentName))");
                if (checkRes.recordset.length > 0) {
                    resolvedDeptId = checkRes.recordset[0].DepartmentID;
                } else {
                    const insertReq = new sql.Request(transaction);
                    const insertRes = await insertReq
                        .input('DepartmentName', sql.NVarChar, deptStr)
                        .query("INSERT INTO Departments (DepartmentName) OUTPUT INSERTED.DepartmentID VALUES (@DepartmentName)");
                    resolvedDeptId = insertRes.recordset[0].DepartmentID;
                }
                deptCache.set(deptKey, resolvedDeptId);
            }

            const appKey = appName.toLowerCase();
            let resolvedProjectId = appCache.get(appKey);
            if (!resolvedProjectId) {
                const checkReq = new sql.Request(transaction);
                const checkRes = await checkReq
                    .input('ProjectName', sql.NVarChar, appName)
                    .query("SELECT ProjectID FROM MasterApplications WHERE LOWER(TRIM(ProjectName)) = LOWER(TRIM(@ProjectName))");
                if (checkRes.recordset.length > 0) {
                    resolvedProjectId = checkRes.recordset[0].ProjectID;
                    
                    if (appURL) {
                        const syncReq = new sql.Request(transaction);
                        await syncReq
                            .input('ProjectID', sql.Int, resolvedProjectId)
                            .input('ApplicationURL', sql.NVarChar, appURL)
                            .query("UPDATE MasterApplications SET ApplicationURL = @ApplicationURL WHERE ProjectID = @ProjectID AND (ApplicationURL IS NULL OR ApplicationURL = '')");
                    }
                    
                    if (appDescription) {
                        const syncDescReq = new sql.Request(transaction);
                        await syncDescReq
                            .input('ProjectID', sql.Int, resolvedProjectId)
                            .input('Description', sql.NVarChar, appDescription)
                            .query("UPDATE MasterApplications SET Description = @Description WHERE ProjectID = @ProjectID AND (Description IS NULL OR Description = '')");
                    }
                } else {
                    const insertReq = new sql.Request(transaction);
                    const insertRes = await insertReq
                        .input('ProjectName', sql.NVarChar, appName)
                        .input('Description', sql.NVarChar, appDescription)
                        .input('UnitID', sql.Int, resolvedUnitId)
                        .input('DepartmentID', sql.Int, resolvedDeptId)
                        .input('ApplicationURL', sql.NVarChar, appURL || null)
                        .query(`
                            INSERT INTO MasterApplications (ProjectName, Description, UnitID, DepartmentID, ApplicationURL, IsActive)
                            OUTPUT INSERTED.ProjectID
                            VALUES (@ProjectName, @Description, @UnitID, @DepartmentID, @ApplicationURL, 1)
                        `);
                    resolvedProjectId = insertRes.recordset[0].ProjectID;
                    newApplicationsCreated++;
                }
                appCache.set(appKey, resolvedProjectId);
            }

            let ticketTypeVal = ticketType || defaults.TicketType;
            if (ticketTypeVal === 'Incident') {
                ticketTypeVal = 'Incident Request';
            }
            if (ticketTypeVal !== 'Incident Request' && ticketTypeVal !== 'Service Request') {
                ticketTypeVal = defaults.TicketType;
            }

            const basicVal = basic !== undefined && basic !== null ? parseInt(basic) : defaults.SLA_Basic_Mins;
            const moderateVal = moderate !== undefined && moderate !== null ? parseInt(moderate) : defaults.SLA_Moderate_Mins;
            const severeVal = severe !== undefined && severe !== null ? parseInt(severe) : defaults.SLA_Severe_Mins;
            const basicValInt = isNaN(basicVal) ? defaults.SLA_Basic_Mins : basicVal;
            const moderateValInt = isNaN(moderateVal) ? defaults.SLA_Moderate_Mins : moderateVal;
            const severeValInt = isNaN(severeVal) ? defaults.SLA_Severe_Mins : severeVal;

            const cacheKey = `${resolvedProjectId}|${ticketTypeVal}|${category.toLowerCase()}|${subCategory.toLowerCase()}`;
            if (!existingClassifications.has(cacheKey)) {
                const classInsertReq = new sql.Request(transaction);
                await classInsertReq
                    .input('ProjectID', sql.Int, resolvedProjectId)
                    .input('Category', sql.NVarChar, category)
                    .input('SubCategory', sql.NVarChar, subCategory)
                    .input('Department', sql.NVarChar, deptStr)
                    .input('Basic', sql.Int, basicValInt)
                    .input('Moderate', sql.Int, moderateValInt)
                    .input('Severe', sql.Int, severeValInt)
                    .input('TicketType', sql.NVarChar, ticketTypeVal)
                    .query(`
                        INSERT INTO TicketClassifications (ProjectID, Category, SubCategory, Department, SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins, IsActive, TicketType)
                        VALUES (@ProjectID, @Category, @SubCategory, @Department, @Basic, @Moderate, @Severe, 1, @TicketType)
                    `);
                existingClassifications.add(cacheKey);
                insertedCount++;
            }
        }

        await transaction.commit();
        transactionStarted = false;

        if (newApplicationsCreated > 0) {
            io.emit('application_created');
        }
        if (insertedCount > 0) {
            io.emit('classification_created');
        }
        await writeDbAudit(defaultOp, 'BULK_CLASSIFICATION_IMPORT', `Bulk processed dynamic sheet matrix upload, batch-inserted ${insertedCount} classifications with explicit URL paths.`);
        res.json({ message: "Matrix paths successfully batch-injected.", count: insertedCount });
    } catch (err) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackErr) {
                console.error("Transaction rollback failed:", rollbackErr);
            }
        }
        res.status(500).json({ error: "Bulk import process failed", details: err.message });
    }
});

module.exports = router;
