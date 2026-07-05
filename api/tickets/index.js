const express = require('express');
const router = express.Router();

router.post('/', async (req, res) => {
    const { getDbConnection, sql, getTicketsDefaults, getTicketClassificationsDefaults, getDefaultOperator, writeDbAudit, sendMockEmail, io } = req.app.get('helpers');
    const { RaisedByID, ProjectID, IssueCategory, IssueSubCategory, Severity, Description, TicketType } = req.body;
    const conn = await getDbConnection();
    const transaction = new sql.Transaction(conn);
    let transactionStarted = false;
    try {
        await transaction.begin();
        transactionStarted = true;

        const ticketsDefaults = await getTicketsDefaults(transaction);
        const classificationDefaults = await getTicketClassificationsDefaults(transaction);

        const resolvedSeverity = (Severity || ticketsDefaults.Severity || 'Basic').trim();
        const resolvedStatus = ticketsDefaults.Status || 'start/accept';

        let resolvedTicketType = TicketType;
        if (!resolvedTicketType) {
            const typeCheck = await new sql.Request(transaction)
                .input('PID', sql.Int, parseInt(ProjectID))
                .input('Cat', sql.NVarChar, IssueCategory)
                .input('Sub', sql.NVarChar, IssueSubCategory)
                .query(`
                    SELECT TOP 1 TicketType 
                    FROM TicketClassifications 
                    WHERE ProjectID = @PID AND Category = @Cat AND SubCategory = @Sub AND IsActive = 1
                `);
            if (typeCheck.recordset.length > 0) {
                resolvedTicketType = typeCheck.recordset[0].TicketType;
            } else {
                resolvedTicketType = classificationDefaults.TicketType || 'Service Request';
            }
        }
        resolvedTicketType = resolvedTicketType.trim();

        const userCheck = await new sql.Request(transaction)
            .input('EmpID', sql.NVarChar, RaisedByID)
            .query("SELECT Name, Email FROM Users WHERE EmpID = @EmpID OR Email = @EmpID");
        const userData = userCheck.recordset[0] || { Name: RaisedByID, Email: RaisedByID };

        const appCheck = await new sql.Request(transaction)
            .input('PID', sql.Int, parseInt(ProjectID))
            .query(`
                SELECT p.ProjectName, p.UnitID, p.DepartmentID, u.UnitName, d.DepartmentName
                FROM MasterApplications p
                INNER JOIN Units u ON p.UnitID = u.UnitID
                INNER JOIN Departments d ON p.DepartmentID = d.DepartmentID
                WHERE p.ProjectID = @PID
            `);
        if (appCheck.recordset.length === 0) {
            throw new Error("Invalid Application selected or Application not mapped to a valid Unit and Department in database.");
        }
        const appInfo = appCheck.recordset[0];

        const classCheck = await new sql.Request(transaction)
            .input('PID', sql.Int, parseInt(ProjectID))
            .input('Cat', sql.NVarChar, IssueCategory)
            .input('Sub', sql.NVarChar, IssueSubCategory)
            .input('TicketType', sql.NVarChar, resolvedTicketType)
            .query(`
                SELECT SLA_Basic_Mins, SLA_Moderate_Mins, SLA_Severe_Mins
                FROM TicketClassifications
                WHERE ProjectID = @PID AND Category = @Cat AND SubCategory = @Sub AND TicketType = @TicketType AND IsActive = 1
            `);
        if (classCheck.recordset.length === 0) {
            throw new Error("SLA configurations for the selected category path do not exist in the database.");
        }
        const classInfo = classCheck.recordset[0];

        const sev = resolvedSeverity.toLowerCase();
        let slaMins;
        if (sev === 'basic') {
            slaMins = classInfo.SLA_Basic_Mins;
        } else if (sev === 'moderate') {
            slaMins = classInfo.SLA_Moderate_Mins;
        } else if (sev === 'severe') {
            slaMins = classInfo.SLA_Severe_Mins;
        } else {
            throw new Error("Invalid severity tier selection.");
        }

        const result = await new sql.Request(transaction)
            .input('UID', sql.NVarChar, RaisedByID)
            .input('PID', sql.Int, parseInt(ProjectID))
            .input('Unit', sql.NVarChar, appInfo.UnitName)
            .input('Dept', sql.NVarChar, appInfo.DepartmentName)
            .input('UnitID', sql.Int, appInfo.UnitID)
            .input('DeptID', sql.Int, appInfo.DepartmentID)
            .input('Cat', sql.NVarChar, IssueCategory)
            .input('Sub', sql.NVarChar, IssueSubCategory)
            .input('Sev', sql.NVarChar, resolvedSeverity)
            .input('Desc', sql.NVarChar, Description)
            .input('SlaMins', sql.Int, slaMins)
            .input('Status', sql.NVarChar, resolvedStatus)
            .input('TicketType', sql.NVarChar, resolvedTicketType)
            .query(`
                DECLARE @CurrentIST DATETIME = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30');
                INSERT INTO Tickets (RaisedByID, ProjectID, Unit, Department, UnitID, DepartmentID, IssueCategory, IssueSubCategory, Severity, Description, Status, CreatedAt, SLA_ResolutionDeadline, SLA_Breached, TicketType)
                OUTPUT INSERTED.TicketID, CONVERT(VARCHAR(25), INSERTED.CreatedAt, 120) AS CreatedAt, CONVERT(VARCHAR(25), INSERTED.SLA_ResolutionDeadline, 120) AS SLA_ResolutionDeadline
                VALUES (@UID, @PID, @Unit, @Dept, @UnitID, @DeptID, @Cat, @Sub, @Sev, @Desc, @Status, @CurrentIST, DATEADD(MINUTE, @SlaMins, @CurrentIST), 0, @TicketType)
            `);
        const ticketID = result.recordset[0].TicketID;
        const opCheckId = RaisedByID || (await getDefaultOperator(transaction));

        await transaction.commit();
        transactionStarted = false;

        await writeDbAudit(opCheckId, 'Ticket Creation', `Registered ticket #${ticketID} [${appInfo.ProjectName}] - Type: ${resolvedTicketType}, Category: ${IssueCategory} / ${IssueSubCategory}`);
        sendMockEmail(
            userData.Email,
            `DISPATCH ALERT: Ticket #${ticketID} Deployed`,
            `Hello ${userData.Name},\n\nYour help desk service request ticket #${ticketID} has been successfully registered for [${appInfo.ProjectName}]. Operational Category path: ${IssueCategory} / ${IssueSubCategory}.`
        );
        io.emit('ticket_raised_broadcast_event');
        res.status(201).json({ message: "Ticket dispatched successfully." });
    } catch (err) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackErr) {
                console.error("Ticket creation rollback failed:", rollbackErr);
            }
        }
        res.status(500).json({ error: err.message });
    }
});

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
    if (!sanitizedRole || !sanitizedUserId) {
        return res.status(400).json({ error: "Session parameters required" });
    }
    try {
        const conn = await getDbConnection();
        const request = conn.request().input('UID', sql.NVarChar, sanitizedUserId);
        
       let query = `
            SELECT t.TicketID, t.RaisedByID, t.AssignedToID, t.ProjectID, t.Department, t.Unit, t.UnitID, t.DepartmentID,
            t.IssueCategory, t.IssueSubCategory, t.Description, t.Severity, t.Status, t.SLA_Breached, t.AssignedByID, t.AcceptedByID,
            t.TotalPausedMinutes, t.ResolutionRemarks, t.TicketType,
            CONVERT(VARCHAR(25), t.OnHoldStartedAt, 120) AS OnHoldStartedAt,
            CONVERT(VARCHAR(25), t.CreatedAt, 120) AS CreatedAt,
            CONVERT(VARCHAR(25), t.SLA_ResolutionDeadline, 120) AS SLA_ResolutionDeadline,
            CONVERT(VARCHAR(25), t.AssignedAt, 120) AS AssignedAt,
            CONVERT(VARCHAR(25), t.ClosedAt, 120) AS ClosedAt,
            p.ProjectName AS ApplicationTool,
            ISNULL(u_raised.Name, t.RaisedByID) AS RaisedByName,
            ISNULL(u_raised.Email, t.RaisedByID) AS RaisedByEmail,
            u_assigned.Name AS AssignedToName, u_assigned.Email AS AssignedToEmail,
            u_assigned_by.Name AS AssignedByName, u_closed_by.Name AS ClosedByName,
            
            -- 🧮 Pure Datetime-safe calculation block bypasses alias string traps cleanly
            CASE 
                WHEN t.ClosedAt IS NOT NULL THEN 
                    DATEDIFF(MINUTE, t.CreatedAt, t.ClosedAt) - ISNULL(t.TotalPausedMinutes, 0)
                ELSE 
                    DATEDIFF(MINUTE, t.CreatedAt, SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30')) - ISNULL(t.TotalPausedMinutes, 0)
            END AS NetProcessingMinutes,

            CASE
                WHEN t.ProjectID IN (
                    SELECT ProjectID FROM ApplicationTeams
                    WHERE LOWER(TRIM(EmpID)) = LOWER(TRIM(@UID))
                       OR LOWER(TRIM(EmpID)) = (SELECT LOWER(TRIM(EmpID)) FROM Users WHERE Email = @UID)
                ) THEN 1
                ELSE 0
            END AS IsFromSupportedTeam
            
            FROM Tickets t
            INNER JOIN MasterApplications p ON t.ProjectID = p.ProjectID
            LEFT JOIN Users u_raised ON (t.RaisedByID = u_raised.EmpID OR t.RaisedByID = u_raised.Email)
            LEFT JOIN Users u_assigned ON t.AssignedToID = u_assigned.EmpID
            LEFT JOIN Users u_assigned_by ON t.AssignedByID = u_assigned_by.EmpID
            LEFT JOIN Users u_closed_by ON t.ClosedByID = u_closed_by.EmpID
            WHERE 1=1
        `;
        const normalizedRole = sanitizedRole.toLowerCase();
        if (normalizedRole === 'user' || normalizedRole === 'normal users') {
            query += " AND (LOWER(TRIM(t.RaisedByID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(u_raised.Email)) = LOWER(TRIM(@UID)))";
        } else if (normalizedRole === 'team member' || normalizedRole === 'support engineer' || normalizedRole === 'engineer') {
            query += " AND (t.ProjectID IN (SELECT ProjectID FROM ApplicationTeams WHERE LOWER(TRIM(EmpID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(EmpID)) = (SELECT LOWER(TRIM(EmpID)) FROM Users WHERE Email = @UID)) OR LOWER(TRIM(t.RaisedByID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(u_raised.Email)) = LOWER(TRIM(@UID)))";
        } else if (normalizedRole === 'application support manager' || normalizedRole === 'team leader' || normalizedRole === 'manager') {
            query += " AND (t.ProjectID IN (SELECT ProjectID FROM ApplicationTeams WHERE LOWER(TRIM(EmpID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(EmpID)) = (SELECT LOWER(TRIM(EmpID)) FROM Users WHERE Email = @UID)) OR LOWER(TRIM(t.RaisedByID)) = LOWER(TRIM(@UID)) OR LOWER(TRIM(u_raised.Email)) = LOWER(TRIM(@UID)))";
        } else if (normalizedRole === 'admin' || normalizedRole === 'administrator') {
            // Global check
        } else {
            query += " AND 1=0";
        }
        const searchQuery = req.query.searchQuery;
        if (searchQuery && searchQuery.trim()) {
            const cleanSearch = `%${searchQuery.trim()}%`;
            request.input('SearchQueryVal', sql.NVarChar, cleanSearch);
            query += ` AND (
                CAST(t.TicketID AS VARCHAR(50)) LIKE @SearchQueryVal
                OR t.RaisedByID LIKE @SearchQueryVal
                OR u_raised.Name LIKE @SearchQueryVal
                OR t.AssignedToID LIKE @SearchQueryVal
                OR u_assigned.Name LIKE @SearchQueryVal
            )`;
        }
        query += " ORDER BY t.CreatedAt DESC";
        const result = await request.query(query);
        if (!result.recordset || result.recordset.length === 0) {
            return res.json([]);
        }
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/:id/eligible-assignees', async (req, res) => {
    const { getDbConnection, sql } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const tRes = await conn.request()
            .input('TID', sql.Int, parseInt(req.params.id))
            .query("SELECT ProjectID, UnitID, Unit FROM Tickets WHERE TicketID = @TID");
        if (tRes.recordset.length === 0) {
            return res.status(404).json({ error: "Ticket not found." });
        }
        const { ProjectID, UnitID, Unit } = tRes.recordset[0];
        const result = await conn.request()
            .input('ProjectID', sql.Int, ProjectID)
            .input('UnitID', sql.Int, UnitID || 0)
            .input('UnitText', sql.NVarChar, Unit || '')
            .query(`
                SELECT DISTINCT u.EmpID, u.Name, u.Email
                FROM Users u
                INNER JOIN ApplicationTeams at ON u.EmpID = at.EmpID
                INNER JOIN UserUnits uu ON u.EmpID = uu.EmpID
                INNER JOIN Units un ON uu.UnitID = un.UnitID
                WHERE at.ProjectID = @ProjectID
                AND (uu.UnitID = @UnitID OR un.UnitName = @UnitText)
                AND (LOWER(TRIM(u.Role)) = 'team member' OR LOWER(TRIM(u.Role)) = 'support engineer')
                AND u.IsActive = 1
            `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/:id', async (req, res) => {
    const { getDbConnection, sql, writeDbAudit, sendMockEmail, io } = req.app.get('helpers');
    const ticketId = req.params.id;
    const { Status, AssignedToID, OperatorID, transition } = req.body;
    const opCheckId = OperatorID || null;
    const assignedToId = AssignedToID || null;
    const curRoleLower = req.body.role ? String(req.body.role).trim().toLowerCase() : '';
    try {
        const conn = await getDbConnection();
        const trackingQuery = await conn.request().input('TID', sql.Int, ticketId).query(`
            SELECT t.TicketID, t.Status, t.OnHoldStartedAt, ISNULL(u.Email, t.RaisedByID) AS Email, ISNULL(u.Name, t.RaisedByID) AS Name, p.ProjectName
            FROM Tickets t
            LEFT JOIN Users u ON (t.RaisedByID = u.EmpID OR t.RaisedByID = u.Email)
            INNER JOIN MasterApplications p ON t.ProjectID = p.ProjectID
            WHERE t.TicketID = @TID
        `);
        const ticketMeta = trackingQuery.recordset[0];
        const wasOnHold = ticketMeta.Status === 'On Hold' && ticketMeta.OnHoldStartedAt;
        if (wasOnHold && transition !== 'hold') {
            await conn.request()
                .input('TID', sql.Int, ticketId)
                .query(`
                    DECLARE @CurrentIST DATETIME = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30');
                    DECLARE @PausedMins INT = DATEDIFF(MINUTE, (SELECT OnHoldStartedAt FROM Tickets WHERE TicketID = @TID), @CurrentIST);
                    UPDATE Tickets
                    SET TotalPausedMinutes = TotalPausedMinutes + ISNULL(@PausedMins, 0),
                    SLA_ResolutionDeadline = DATEADD(MINUTE, ISNULL(@PausedMins, 0), SLA_ResolutionDeadline),
                    OnHoldStartedAt = NULL
                    WHERE TicketID = @TID
                `);
        }
        if (transition === 'hold') {
            await conn.request()
                .input('TID', sql.Int, ticketId)
                .query("UPDATE Tickets SET Status = 'On Hold', OnHoldStartedAt = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30') WHERE TicketID = @TID");
            await writeDbAudit(opCheckId, 'Ticket Paused', `Placed Ticket #${ticketId} on hold.`);
            sendMockEmail(ticketMeta.Email, `TICKET PAUSED: Ticket #${ticketId} On Hold`, `Hello ${ticketMeta.Name},\n\nYour support ticket #${ticketId} has been placed On Hold.`);
        } else if (transition === 'resume') {
            await conn.request()
                .input('TID', sql.Int, ticketId)
                .query("UPDATE Tickets SET Status = 'In Progress' WHERE TicketID = @TID");
            await writeDbAudit(opCheckId, 'Ticket Resumed', `Resumed Ticket #${ticketId} into In Progress phase.`);
            sendMockEmail(ticketMeta.Email, `TICKET RESUMED: Ticket #${ticketId} Active`, `Hello ${ticketMeta.Name},\n\nYour support ticket #${ticketId} has been resumed and is In Progress.`);
        } else if (transition === 'claim') {
            await conn.request()
                .input('TID', sql.Int, ticketId).input('OpID', sql.NVarChar, opCheckId)
                .query("UPDATE Tickets SET Status = 'In Progress', AssignedToID = @OpID, AssignedByID = @OpID, AssignedAt = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30') WHERE TicketID = @TID");
            await writeDbAudit(opCheckId, 'Ticket Claimed', `Operator claimed Ticket #${ticketId}`);
            sendMockEmail(ticketMeta.Email, `TASK CLAIM ALERT: Ticket #${ticketId} Processing`, `Hello ${ticketMeta.Name},\n\nYour support ticket #${ticketId} has been accepted by team member: ${opCheckId}.`);
        } else if (Status === 'Closed' || transition === 'close') {
            const { ResolutionRemarks } = req.body;
            await conn.request()
                .input('TID', sql.Int, ticketId)
                .input('OpID', sql.NVarChar, opCheckId)
                .input('Remarks', sql.NVarChar, ResolutionRemarks || '')
                .query("UPDATE Tickets SET Status = 'Closed', ClosedByID = @OpID, ClosedAt = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30'), ResolutionRemarks = @Remarks WHERE TicketID = @TID");
            await writeDbAudit(opCheckId, 'Ticket Closed', `Operator closed Ticket #${ticketId} with remarks: ${ResolutionRemarks}`);
            sendMockEmail(ticketMeta.Email, `RESOLUTION COMPLETED: Ticket #${ticketId} Finalized`, `Hello ${ticketMeta.Name},\n\nYour support ticket #${ticketId} has been resolved and closed.`);
        } else if (assignedToId) {
            await conn.request()
                .input('TID', sql.Int, ticketId).input('EngID', sql.NVarChar, assignedToId).input('OpID', sql.NVarChar, opCheckId)
                .query("UPDATE Tickets SET AssignedToID = @EngID, AssignedByID = @OpID, AssignedAt = SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30') WHERE TicketID = @TID");
            await writeDbAudit(opCheckId, 'Ticket Assigned', `Assigned Ticket #${ticketId} to Support Operator: ${assignedToId}`);
            const engQuery = await conn.request().input('EngID', sql.NVarChar, assignedToId).query("SELECT Email, Name FROM Users WHERE EmpID = @EngID");
            if (engQuery.recordset.length > 0) {
                sendMockEmail(engQuery.recordset[0].Email, `QUEUE TASK ASSIGNED: Ticket #${ticketId}`, `Hello ${engQuery.recordset[0].Name},\n\nYou have been assigned ticket #${ticketId}.`);
            }
        }
        io.emit('ticket_raised_broadcast_event');
        res.json({ message: "Ticket processed." });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
