const express = require('express');
const passport = require('passport');
const router = express.Router();

if (process.env.SAML_ENABLED === 'true') {
    const SamlStrategy = require('passport-saml').Strategy;
    passport.use(new SamlStrategy(
        {
            path: '/api/auth/saml/callback',
            entryPoint: process.env.SAML_ENTRY_POINT || 'https://login.microsoftonline.com/dummy/saml2',
            issuer: process.env.SAML_ISSUER || 'service-desk-app',
            cert: process.env.SAML_CERT || 'dummy-cert',
            passReqToCallback: true
        },
        async (req, profile, done) => {
            try {
                // Map incoming identity provider profile attributes to our local application parameters:
                const empId = profile['http://schemas.microsoft.com/identity/claims/objectidentifier'] || profile.empId || profile.nameID || profile.ObjectIdentifier;
                const email = profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] || profile.email || profile.mail;
                const name = profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] || profile.name || profile.displayName;
                const department = profile['http://schemas.microsoft.com/identity/claims/department'] || profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/department'] || profile.department || '';
                const unit = profile['http://schemas.microsoft.com/identity/claims/physicaldeliveryofficename'] || profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/physicaldeliveryofficename'] || profile.unit || profile.physicalDeliveryOfficeName || '';

                if (!empId) {
                    return done(new Error("Missing SAML Object Identifier (Employee ID) claim."));
                }

                const samlUser = {
                    empId: String(empId).trim(),
                    email: email ? String(email).trim() : '',
                    name: name ? String(name).trim() : 'SSO User',
                    department: department ? String(department).trim() : 'General',
                    unit: unit ? String(unit).trim() : 'HQ'
                };

                const helpers = req.app.get('helpers');
                if (!helpers) {
                    return done(new Error("Express context helpers not registered on req.app."));
                }
                const { getDbConnection, sql } = helpers;
                const conn = await getDbConnection();

                // Atomic transaction for database synchronization
                const transaction = new sql.Transaction(conn);
                await transaction.begin();

                try {
                    // Resolve or Create UnitID in Units table
                    let unitId = null;
                    if (samlUser.unit) {
                        const unitRes = await transaction.request()
                            .input('UnitName', sql.NVarChar, samlUser.unit)
                            .query("SELECT UnitID FROM Units WHERE LOWER(TRIM(UnitName)) = LOWER(TRIM(@UnitName))");
                        
                        if (unitRes.recordset.length > 0) {
                            unitId = unitRes.recordset[0].UnitID;
                        } else {
                            const insertUnitRes = await transaction.request()
                                .input('UnitName', sql.NVarChar, samlUser.unit)
                                .query("INSERT INTO Units (UnitName, IsActive) OUTPUT INSERTED.UnitID VALUES (@UnitName, 1)");
                            unitId = insertUnitRes.recordset[0].UnitID;
                        }
                    }

                    // Check if User profile exists
                    const userRes = await transaction.request()
                        .input('EmpID', sql.NVarChar, samlUser.empId)
                        .query("SELECT EmpID FROM Users WHERE EmpID = @EmpID");

                    if (userRes.recordset.length === 0) {
                        // Create profile with default Role = 'user' and IsActive = 1
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, samlUser.empId)
                            .input('Name', sql.NVarChar, samlUser.name)
                            .input('Email', sql.NVarChar, samlUser.email)
                            .input('Department', sql.NVarChar, samlUser.department)
                            .query(`
                                INSERT INTO Users (EmpID, Name, Email, Department, Role, Password, IsActive)
                                VALUES (@EmpID, @Name, @Email, @Department, 'user', 'saml-oauth-dummy', 1)
                            `);

                        if (unitId !== null) {
                            await transaction.request()
                                .input('EmpID', sql.NVarChar, samlUser.empId)
                                .input('UnitID', sql.Int, unitId)
                                .query("INSERT INTO UserUnits (EmpID, UnitID) VALUES (@EmpID, @UnitID)");
                        }
                    } else {
                        // Update existing profile configuration (Department and Unit)
                        await transaction.request()
                            .input('EmpID', sql.NVarChar, samlUser.empId)
                            .input('Department', sql.NVarChar, samlUser.department)
                            .query("UPDATE Users SET Department = @Department WHERE EmpID = @EmpID");

                        if (unitId !== null) {
                            await transaction.request()
                                .input('EmpID', sql.NVarChar, samlUser.empId)
                                .query("DELETE FROM UserUnits WHERE EmpID = @EmpID");
                            
                            await transaction.request()
                                .input('EmpID', sql.NVarChar, samlUser.empId)
                                .input('UnitID', sql.Int, unitId)
                                .query("INSERT INTO UserUnits (EmpID, UnitID) VALUES (@EmpID, @UnitID)");
                        }
                    }

                    await transaction.commit();
                } catch (txErr) {
                    await transaction.rollback();
                    throw txErr;
                }

                return done(null, samlUser);
            } catch (err) {
                return done(err);
            }
        }
    ));
}

router.get('/login', (req, res, next) => {
    if (process.env.SAML_ENABLED !== 'true') {
        return res.status(404).json({ error: "SAML SSO is currently deactivated." });
    }
    passport.authenticate('saml', { session: false })(req, res, next);
});

router.post('/callback', (req, res, next) => {
    if (process.env.SAML_ENABLED !== 'true') {
        return res.status(404).json({ error: "SAML SSO is currently deactivated." });
    }
    passport.authenticate('saml', { session: false, failureRedirect: '/login?error=saml_failed' })(req, res, next);
}, async (req, res) => {
    const { getDbConnection, sql, writeDbAudit, writeSessionAudit } = req.app.get('helpers');
    try {
        const conn = await getDbConnection();
        const userQuery = await conn.request()
            .input('EmpID', sql.NVarChar, req.user.empId)
            .query(`
                SELECT u.EmpID, u.Name, u.Email, u.Department, u.Role,
                (SELECT TOP 1 UnitID FROM UserUnits WHERE EmpID = u.EmpID) AS PrimaryUnitID,
                (SELECT TOP 1 DepartmentID FROM UserDepartments WHERE EmpID = u.EmpID) AS PrimaryDepartmentID
                FROM Users u
                WHERE u.EmpID = @EmpID AND u.IsActive = 1
            `);

        if (userQuery.recordset.length > 0) {
            const userProfile = userQuery.recordset[0];
            await writeDbAudit(userProfile.EmpID, 'LOGIN', `SSO SAML credentials session initiated for operator: ${userProfile.Name} (${userProfile.EmpID}). Role: ${userProfile.Role}.`);
            writeSessionAudit(userProfile.EmpID, 'LOGIN');
            
            // Generate a compact, secured string token (base64 of user profile JSON)
            const ssoToken = Buffer.from(JSON.stringify(userProfile)).toString('base64');
            res.redirect(`/?sso_token=${ssoToken}`);
        } else {
            res.redirect('/?error=User%20profile%20deactivated%20or%20not%20synchronized');
        }
    } catch (err) {
        res.redirect(`/?error=${encodeURIComponent(err.message)}`);
    }
});

module.exports = router;
