const express = require('express');
const router = express.Router();

router.post('/login', async (req, res) => {
    if (process.env.SAML_ENABLED === 'true') {
        return res.redirect('/api/auth/saml/login');
    }
    const { getDbConnection, sql, writeDbAudit, writeSessionAudit } = req.app.get('helpers');
    const { EmpID, Password } = req.body;
    if (!EmpID || !Password) {
        return res.status(400).json({ error: "Employee ID and Password are required." });
    }
    try {
        const conn = await getDbConnection();
        const userQuery = await conn.request()
            .input('EmpID', sql.NVarChar, EmpID)
            .query(`
                SELECT u.EmpID, u.Name, u.Email, u.Department, u.Role, u.Password,
                (SELECT TOP 1 UnitID FROM UserUnits WHERE EmpID = u.EmpID) AS PrimaryUnitID,
                (SELECT TOP 1 DepartmentID FROM UserDepartments WHERE EmpID = u.EmpID) AS PrimaryDepartmentID
                FROM Users u
                WHERE (u.EmpID = @EmpID OR u.Email = @EmpID) AND u.IsActive = 1
            `);
        if (userQuery.recordset.length > 0) {
            const user = userQuery.recordset[0];
            if (user.Password === Password) {
                await writeDbAudit(user.EmpID, 'LOGIN', `Traditional credentials session initiated for operator: ${user.Name} (${user.EmpID}). Role: ${user.Role}.`);
                writeSessionAudit(user.EmpID, 'LOGIN');
                const { Password: _, ...profile } = user;
                res.json(profile);
            } else {
                res.status(401).json({ error: "Invalid password credentials." });
            }
        } else {
            res.status(404).json({ error: "Employee ID / Email not registered or profile deactivated." });
        }
    } catch (err) {
        res.status(500).json({ error: "Authentication transactional fault", details: err.message });
    }
});

router.post('/logout', async (req, res) => {
    const { writeDbAudit, writeSessionAudit } = req.app.get('helpers');
    const { EmpID } = req.body;
    if (EmpID) {
        try {
            await writeDbAudit(EmpID, 'LOGOUT', `Operator logged out cleanly.`);
            writeSessionAudit(EmpID, 'LOGOUT');
        } catch (err) {
            console.error("Logout audit log failure:", err.message);
        }
    }
    res.json({ message: "Logged out successfully" });
});

router.use('/saml', require('./saml'));

module.exports = router;
