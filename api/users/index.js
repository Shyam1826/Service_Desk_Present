const express = require('express');
const router = express.Router();

router.get('/', async (req, res) => {
    const { getDbConnection, sql } = req.app.get('helpers');
    const roleParam = req.query.role || req.query.Role;
    const userIdParam = req.query.userId || req.query.UserId || req.query.userid;
    const getQueryParamString = (param) => {
        if (!param) return '';
        if (Array.isArray(param)) return String(param[0]).trim();
        return String(param).trim();
    };
    const sanitizedRole = getQueryParamString(roleParam);
    const sanitizedUserId = getQueryParamString(userIdParam);
    try {
        const conn = await getDbConnection();
        const normRole = sanitizedRole.toLowerCase();
        let query = "SELECT EmpID, Name, Email, Department, Role, IsActive FROM Users WHERE 1 = 1";
        const request = conn.request();
        if (normRole === 'admin' || normRole === 'administrator') {
            // Admin list access
        } else if (normRole === 'application support manager' || normRole === 'team leader' || normRole === 'manager') {
            request.input('ManagerID', sql.NVarChar, sanitizedUserId);
            query += ` AND EmpID IN (
                SELECT DISTINCT u.EmpID
                FROM Users u
                INNER JOIN UserUnits uu ON u.EmpID = uu.EmpID
                INNER JOIN UserDepartments ud ON u.EmpID = ud.EmpID
                WHERE uu.UnitID IN (SELECT UnitID FROM UserUnits WHERE EmpID = @ManagerID)
                AND ud.DepartmentID IN (SELECT DepartmentID FROM UserDepartments WHERE EmpID = @ManagerID)
            )`;
        } else {
            request.input('SelfID', sql.NVarChar, sanitizedUserId);
            query += " AND EmpID = @SelfID";
        }
        query += " ORDER BY EmpID ASC";
        const usersResult = await request.query(query);
        const unitsResult = await conn.request().query("SELECT EmpID, UnitID FROM UserUnits");
        const deptsResult = await conn.request().query("SELECT EmpID, DepartmentID FROM UserDepartments");
        const appsResult = await conn.request().query("SELECT EmpID, ProjectID FROM ApplicationTeams");
        const users = usersResult.recordset.map(user => {
            user.UnitIDs = [...new Set(unitsResult.recordset.filter(uu => uu.EmpID === user.EmpID).map(uu => uu.UnitID))];
            user.DepartmentIDs = [...new Set(deptsResult.recordset.filter(ud => ud.EmpID === user.EmpID).map(ud => ud.DepartmentID))];
            user.ProjectIDs = [...new Set(appsResult.recordset.filter(at => at.EmpID === user.EmpID).map(at => at.ProjectID))];
            return user;
        });
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch operator listings", details: err.message });
    }
});

router.post('/', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, logSystemEvent, io } = req.app.get('helpers');
    const { EmpID, Name, Email, Department, Role, Password, UnitIDs, DepartmentIDs, ProjectIDs } = req.body;
    if (!EmpID || !Name || !Email || !Department || !Role || !Password) {
        return res.status(400).json({ error: "All fields are mandatory." });
    }
    let sanitizedRole = String(Role).trim().toLowerCase();
    if (sanitizedRole === 'administrator') sanitizedRole = 'admin';
    if (sanitizedRole === 'normal users') sanitizedRole = 'user';
    try {
        const conn = await getDbConnection();
        const check = await conn.request().input('EmpID', sql.NVarChar, EmpID).query("SELECT EmpID FROM Users WHERE EmpID = @EmpID");
        if (check.recordset.length > 0) return res.status(409).json({ error: "Employee Profile ID already registered." });
        const transaction = new sql.Transaction(conn);
        await transaction.begin();
        try {
            await transaction.request()
                .input('EmpID', sql.NVarChar, EmpID)
                .input('Name', sql.NVarChar, Name)
                .input('Email', sql.NVarChar, Email)
                .input('Department', sql.NVarChar, Department)
                .input('Role', sql.NVarChar, sanitizedRole)
                .input('Password', sql.NVarChar, Password)
                .query("INSERT INTO Users (EmpID, Name, Email, Department, Role, Password, IsActive) VALUES (@EmpID, @Name, @Email, @Department, @Role, @Password, 1)");
            if (sanitizedRole !== 'user') {
                if (Array.isArray(UnitIDs)) {
                    const uniqueUnits = [...new Set(UnitIDs)];
                    for (let uid of uniqueUnits) {
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, EmpID)
                            .input('UnitID', sql.Int, parseInt(uid))
                            .query("INSERT INTO UserUnits (EmpID, UnitID) VALUES (@EmpID, @UnitID)");
                    }
                }
                if (Array.isArray(DepartmentIDs)) {
                    const uniqueDepts = [...new Set(DepartmentIDs)];
                    for (let did of uniqueDepts) {
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, EmpID)
                            .input('DepartmentID', sql.Int, parseInt(did))
                            .query("INSERT INTO UserDepartments (EmpID, DepartmentID) VALUES (@EmpID, @DepartmentID)");
                    }
                }
                if (Array.isArray(ProjectIDs)) {
                    const uniqueProjects = [...new Set(ProjectIDs)];
                    for (let pid of uniqueProjects) {
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, EmpID)
                            .input('ProjectID', sql.Int, parseInt(pid))
                            .input('Role', sql.NVarChar, sanitizedRole)
                            .query("INSERT INTO ApplicationTeams (EmpID, ProjectID, TeamRole) VALUES (@EmpID, @ProjectID, @Role)");
                    }
                }
            }
            const defaultOp = await getDefaultOperator(transaction);
            await transaction.commit();
            io.emit('user_team_updated');
            await writeDbAudit(defaultOp, 'OPERATOR_CREATION', `Administrator created new user: ${Name} (${EmpID}) as Role: ${sanitizedRole}.`);
            logSystemEvent('audit', defaultOp, 'OPERATOR_CREATION', `Administrator created new user: ${Name} (${EmpID}) as Role: ${sanitizedRole}.`);
            res.status(201).json({ message: "Operator profile created successfully." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/assign-teams', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, logSystemEvent, io } = req.app.get('helpers');
    const { EmpID, Name, Email, Role, UnitIDs, DepartmentIDs, ProjectIDs } = req.body;
    if (!EmpID) {
        return res.status(400).json({ error: "Missing required EmpID parameter." });
    }
    try {
        const conn = await getDbConnection();
        const transaction = new sql.Transaction(conn);
        await transaction.begin();
        try {
            let sanitizedRole = Role ? String(Role).trim().toLowerCase() : 'team member';
            if (sanitizedRole === 'administrator') sanitizedRole = 'admin';
            if (sanitizedRole === 'normal users') sanitizedRole = 'user';
            if (Name && Email) {
                await transaction.request()
                    .input('EmpID', sql.NVarChar, EmpID)
                    .input('Name', sql.NVarChar, Name)
                    .input('Email', sql.NVarChar, Email)
                    .input('Role', sql.NVarChar, sanitizedRole)
                    .query("UPDATE Users SET Name = @Name, Email = @Email, Role = @Role WHERE EmpID = @EmpID");
            }
            await transaction.request().input('EmpID', sql.NVarChar, EmpID).query("DELETE FROM UserUnits WHERE EmpID = @EmpID");
            await transaction.request().input('EmpID', sql.NVarChar, EmpID).query("DELETE FROM UserDepartments WHERE EmpID = @EmpID");
            await transaction.request().input('EmpID', sql.NVarChar, EmpID).query("DELETE FROM ApplicationTeams WHERE EmpID = @EmpID");
            if (sanitizedRole !== 'user') {
                if (Array.isArray(UnitIDs)) {
                    const uniqueUnits = [...new Set(UnitIDs)];
                    for (let uid of uniqueUnits) {
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, EmpID)
                            .input('UnitID', sql.Int, parseInt(uid))
                            .query("INSERT INTO UserUnits (EmpID, UnitID) VALUES (@EmpID, @UnitID)");
                    }
                }
                if (Array.isArray(DepartmentIDs)) {
                    const uniqueDepts = [...new Set(DepartmentIDs)];
                    for (let did of uniqueDepts) {
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, EmpID)
                            .input('DepartmentID', sql.Int, parseInt(did))
                            .query("INSERT INTO UserDepartments (EmpID, DepartmentID) VALUES (@EmpID, @DepartmentID)");
                    }
                }
                if (Array.isArray(ProjectIDs)) {
                    const uniqueProjects = [...new Set(ProjectIDs)];
                    for (let pid of uniqueProjects) {
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, EmpID)
                            .input('ProjectID', sql.Int, parseInt(pid))
                            .input('Role', sql.NVarChar, sanitizedRole)
                            .query("INSERT INTO ApplicationTeams (EmpID, ProjectID, TeamRole) VALUES (@EmpID, @ProjectID, @Role)");
                    }
                }
            }
            const defaultOp = await getDefaultOperator(transaction);
            await transaction.commit();
            io.emit('user_team_updated');
            await writeDbAudit(defaultOp, 'STAFF_TEAM_MOBILITY', `Admin redistributed project mapping boundaries for Operator profile: ${EmpID}.`);
            logSystemEvent('audit', defaultOp, 'STAFF_TEAM_MOBILITY', `Admin redistributed project mapping boundaries for Operator profile: ${EmpID}.`);
            res.json({ message: "Staff application assignment matrices successfully re-allocated." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: "Failed to rewrite system mobility teams configuration", details: err.message });
    }
});

router.get('/project-staff', async (req, res) => {
    const { getDbConnection } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const result = await conn.request().query("SELECT MappingID AS TeamID, ProjectID, EmpID, TeamRole FROM ApplicationTeams");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch project staff clearances", details: err.message });
    }
});

router.get('/engineers', async (req, res) => {
    const { getDbConnection } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const result = await conn.request()
            .query("SELECT EmpID, Name, Email, Department FROM Users WHERE (LOWER(TRIM(Role)) = 'team member' OR LOWER(TRIM(Role)) = 'support engineer') AND IsActive = 1");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch engineers list", details: err.message });
    }
});

router.put('/:id/deactivate', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        await conn.request().input('EmpID', sql.NVarChar, req.params.id).query("UPDATE Users SET IsActive = 0 WHERE EmpID = @EmpID");
        const defaultOp = await getDefaultOperator(conn);
        io.emit('user_team_updated');
        await writeDbAudit(defaultOp, 'USER_DEACTIVATION', `Suspended employee operator profile: ${req.params.id}`);
        res.json({ message: "Operator profile suspended." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/toggle', async (req, res) => {
    const { getDbConnection, sql, getDefaultOperator, writeDbAudit, io } = req.app.get('helpers');
    const { EmpID } = req.body;
    if (!EmpID) {
        return res.status(400).json({ error: "EmpID is required." });
    }
    try {
        const conn = await getDbConnection();
        const transaction = new sql.Transaction(conn);
        await transaction.begin();
        try {
            await transaction.request()
                .input('EmpID', sql.NVarChar, EmpID)
                .query("UPDATE Users SET IsActive = CASE WHEN ISNULL(IsActive, 1) = 1 THEN 0 ELSE 1 END WHERE EmpID = @EmpID");
            await transaction.commit();
            const defaultOp = await getDefaultOperator(conn);
            io.emit('user_team_updated');
            await writeDbAudit(defaultOp, 'USER_TOGGLE', `Toggled active status of User EmpID: ${EmpID}`);
            res.json({ message: "User status toggled successfully." });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
