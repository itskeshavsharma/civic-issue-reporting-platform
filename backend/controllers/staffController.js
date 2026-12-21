const User = require('../models/User');
const Ward = require('../models/Ward');
const Department = require('../models/Department');
const Complaint = require('../models/Complaint');
const AuditLog = require('../models/AuditLog');
const { admin, auth } = require('../config/firebase');

/**
 * Valid parent creation permissions:
 * - super_admin can create managing_officer, ward_officer, field_officer
 * - managing_officer can create ward_officer, field_officer
 * - ward_officer can create field_officer (within their own ward only)
 */
const CAN_CREATE_ROLE = {
  super_admin: ['managing_officer', 'ward_officer', 'field_officer'],
  managing_officer: ['ward_officer', 'field_officer'],
  ward_officer: ['field_officer'],
};

const ROLE_RANK = {
  super_admin: 4,
  managing_officer: 3,
  ward_officer: 2,
  field_officer: 1,
  citizen: 0,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Strict hierarchy check helper.
 * Ensures a caller can ONLY edit, reset password, revoke, restore, or inspect
 * subordinate officer accounts strictly below their own role tier,
 * and for ward_officer, strictly within their own ward.
 */
async function canManageTarget(caller, target) {
  if (!caller || !target) {
    return { ok: false, status: 400, message: 'Invalid user context.' };
  }

  if (target.firebaseUid === caller.uid) {
    return {
      ok: false,
      status: 400,
      message: 'You cannot perform administrative staff actions on your own account. Use /profile instead.',
    };
  }

  if (target.role === 'citizen') {
    return {
      ok: false,
      status: 403,
      message: 'Citizen accounts cannot be managed through the municipal staff endpoint.',
    };
  }

  const callerRank = ROLE_RANK[caller.role] || 0;
  const targetRank = ROLE_RANK[target.role] || 0;

  if (callerRank <= targetRank) {
    return {
      ok: false,
      status: 403,
      message: `Forbidden: As a ${caller.role}, you cannot manage a peer or superior (${target.role}) account.`,
    };
  }

  if (caller.role === 'ward_officer') {
    const callerDoc = await User.findOne({ firebaseUid: caller.uid });
    const callerWardId = String(callerDoc?.wardId || caller.wardId?._id || caller.wardId || '');
    const targetWardId = String(target.wardId?._id || target.wardId || '');

    if (!callerWardId || callerWardId !== targetWardId) {
      return {
        ok: false,
        status: 403,
        message: 'Forbidden: Ward Officers can only manage Field Officers within their own assigned ward.',
      };
    }
  }

  return { ok: true };
}

/**
 * @desc    Create Municipal Officer in Hierarchy
 * @route   POST /api/staff/create (and POST /api/staff)
 * @access  Private (super_admin, managing_officer, ward_officer)
 */
const createOfficer = async (req, res, next) => {
  let createdFirebaseUid = null;
  try {
    const { email, password, name, role, wardId, departmentId, phone } = req.body;
    const creatorRole = req.user.role;

    if (!email || !password || !name || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email, temporary password, full name, and role are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const allowedRoles = CAN_CREATE_ROLE[creatorRole] || [];
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: As a ${creatorRole}, you can only provision officers of role: [${allowedRoles.join(', ')}].`,
      });
    }

    // Role-specific validations
    let effectiveWardId = wardId || null;
    let effectiveDepartmentId = departmentId || null;

    if (role === 'managing_officer') {
      effectiveWardId = null;
      effectiveDepartmentId = null;
    } else if (role === 'ward_officer') {
      effectiveDepartmentId = null;
      if (!effectiveWardId) {
        return res.status(400).json({
          success: false,
          message: 'Ward selection is required for Ward Officer accounts.',
        });
      }
      const wardExists = await Ward.findById(effectiveWardId);
      if (!wardExists || !wardExists.isActive) {
        return res.status(400).json({ success: false, message: 'Invalid or inactive Ward selected.' });
      }
    } else if (role === 'field_officer') {
      // If creator is ward_officer, ALWAYS lock to their own ward
      if (creatorRole === 'ward_officer') {
        const creatorDoc = await User.findOne({ firebaseUid: req.user.uid });
        if (!creatorDoc || !creatorDoc.wardId) {
          return res.status(400).json({ success: false, message: 'Your account is not linked to any active ward.' });
        }
        effectiveWardId = creatorDoc.wardId;
      }

      if (!effectiveWardId || !effectiveDepartmentId) {
        return res.status(400).json({
          success: false,
          message: 'Both Ward and Department are required for Field Officer accounts.',
        });
      }

      const [wardExists, deptExists] = await Promise.all([
        Ward.findById(effectiveWardId),
        Department.findById(effectiveDepartmentId),
      ]);

      if (!wardExists || !wardExists.isActive) {
        return res.status(400).json({ success: false, message: 'Invalid or inactive Ward selected.' });
      }
      if (!deptExists || !deptExists.isActive) {
        return res.status(400).json({ success: false, message: 'Invalid or inactive Department selected.' });
      }
    }

    if (!auth) {
      return res.status(500).json({ success: false, message: 'Firebase Admin Auth is not initialized on server.' });
    }

    // 1. Create User in Firebase Auth
    const userRecord = await auth.createUser({
      email: normalizedEmail,
      password: String(password),
      displayName: name.trim(),
    });
    createdFirebaseUid = userRecord.uid;

    // 2. Set Custom User Claims
    await auth.setCustomUserClaims(userRecord.uid, {
      role,
      wardId: effectiveWardId ? String(effectiveWardId) : null,
      departmentId: effectiveDepartmentId ? String(effectiveDepartmentId) : null,
    });

    // 3. Create Record in MongoDB User collection
    const userDoc = await User.create({
      firebaseUid: userRecord.uid,
      email: normalizedEmail,
      name: name.trim(),
      phone: (phone || '').trim(),
      role,
      wardId: effectiveWardId,
      departmentId: effectiveDepartmentId,
      isActive: true,
    });

    const populated = await User.findById(userDoc._id)
      .populate('wardId')
      .populate('departmentId');

    return res.status(201).json({
      success: true,
      message: `Municipal officer "${name.trim()}" provisioned as ${role}.`,
      officer: populated,
    });
  } catch (error) {
    // Roll back Firebase Auth user if MongoDB persistence failed
    if (createdFirebaseUid && auth) {
      await auth.deleteUser(createdFirebaseUid).catch(() => {});
    }
    console.error('[CreateOfficer Error]:', error);
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({
        success: false,
        message: 'An officer with this email already exists in Firebase Auth.',
      });
    }
    if (error.code === 'auth/invalid-password') {
      return res.status(400).json({
        success: false,
        message: 'Invalid password. Must be at least 6 characters long.',
      });
    }
    if (error.code === 'auth/invalid-email') {
      return res.status(400).json({
        success: false,
        message: 'Invalid email address format.',
      });
    }
    next(error);
  }
};

/**
 * @desc    List Subordinate Officers based on caller role
 * @route   GET /api/staff
 * @access  Private (Staff: super_admin, managing_officer, ward_officer)
 */
const listOfficers = async (req, res, next) => {
  try {
    const callerRole = req.user.role;
    const { role, wardId, departmentId, includeRevoked = 'true' } = req.query;

    const query = {};
    if (includeRevoked !== 'true') {
      query.isActive = true;
    }

    if (callerRole === 'super_admin') {
      if (role) {
        query.role = role;
      } else {
        query.role = { $in: ['managing_officer', 'ward_officer', 'field_officer'] };
      }
      if (wardId) query.wardId = wardId;
      if (departmentId) query.departmentId = departmentId;
    } else if (callerRole === 'managing_officer') {
      query.role = role && ['ward_officer', 'field_officer'].includes(role)
        ? role
        : { $in: ['ward_officer', 'field_officer'] };
      if (wardId) query.wardId = wardId;
      if (departmentId) query.departmentId = departmentId;
    } else if (callerRole === 'ward_officer') {
      const callerDoc = await User.findOne({ firebaseUid: req.user.uid });
      if (!callerDoc || !callerDoc.wardId) {
        return res.status(200).json({
          success: true,
          count: 0,
          officers: [],
        });
      }
      query.role = 'field_officer';
      query.wardId = callerDoc.wardId;
      if (departmentId) query.departmentId = departmentId;
    } else {
      return res.status(403).json({ success: false, message: 'Not authorized to list personnel.' });
    }

    const officers = await User.find(query)
      .populate('wardId')
      .populate('departmentId')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: officers.length,
      officers,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Edit Officer details (Name, Email, Phone, Ward, Department, isOnLeave, optional Password)
 * @route   PATCH /api/staff/:id
 * @access  Private (super_admin, managing_officer, ward_officer)
 */
const updateOfficer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, phone, wardId, departmentId, isOnLeave, password } = req.body;

    const officer = await User.findById(id);
    if (!officer) {
      return res.status(404).json({ success: false, message: 'Officer not found.' });
    }

    // Strict hierarchy guard
    const authCheck = await canManageTarget(req.user, officer);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, message: authCheck.message });
    }

    // Optional email validation & uniqueness check
    let normalizedEmail = null;
    if (email !== undefined && String(email).trim() !== '') {
      normalizedEmail = String(email).trim().toLowerCase();
      if (!EMAIL_REGEX.test(normalizedEmail)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      }
      if (normalizedEmail !== officer.email) {
        const duplicate = await User.findOne({ email: normalizedEmail, _id: { $ne: officer._id } });
        if (duplicate) {
          return res.status(409).json({ success: false, message: 'Another account already uses this email address.' });
        }
      }
    }

    if (password !== undefined && String(password).length > 0 && String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    // Determine effective ward/department updates
    let nextWardId = officer.wardId;
    if (wardId !== undefined && req.user.role !== 'ward_officer' && officer.role !== 'managing_officer') {
      if (wardId) {
        const wardExists = await Ward.findById(wardId);
        if (!wardExists || !wardExists.isActive) {
          return res.status(400).json({ success: false, message: 'Invalid or inactive Ward selected.' });
        }
        nextWardId = wardId;
      } else {
        nextWardId = null;
      }
    }

    let nextDeptId = officer.departmentId;
    if (departmentId !== undefined && officer.role === 'field_officer') {
      if (departmentId) {
        const deptExists = await Department.findById(departmentId);
        if (!deptExists || !deptExists.isActive) {
          return res.status(400).json({ success: false, message: 'Invalid or inactive Department selected.' });
        }
        nextDeptId = departmentId;
      } else {
        nextDeptId = null;
      }
    }

    // Sync Firebase Auth FIRST so email/password errors fail before DB mutates
    if (auth && officer.firebaseUid) {
      const fbUpdates = {};
      if (name && String(name).trim()) fbUpdates.displayName = String(name).trim();
      if (normalizedEmail && normalizedEmail !== officer.email) fbUpdates.email = normalizedEmail;
      if (password && String(password).length >= 6) fbUpdates.password = String(password);

      if (Object.keys(fbUpdates).length > 0) {
        await auth.updateUser(officer.firebaseUid, fbUpdates);
      }

      await auth.setCustomUserClaims(officer.firebaseUid, {
        role: officer.role,
        wardId: nextWardId ? String(nextWardId) : null,
        departmentId: nextDeptId ? String(nextDeptId) : null,
      }).catch((err) => {
        console.warn('[UpdateOfficer] Custom claims sync warning:', err.message);
      });
    }

    if (name && String(name).trim()) officer.name = String(name).trim();
    if (normalizedEmail && normalizedEmail !== officer.email) officer.email = normalizedEmail;
    if (phone !== undefined) officer.phone = String(phone).trim();
    officer.wardId = nextWardId;
    officer.departmentId = nextDeptId;
    if (isOnLeave !== undefined) {
      officer.isOnLeave = Boolean(isOnLeave === true || isOnLeave === 'true');
    }

    await officer.save();

    const populated = await User.findById(officer._id)
      .populate('wardId')
      .populate('departmentId');

    return res.status(200).json({
      success: true,
      message: `Officer details for "${officer.name}" updated successfully.`,
      officer: populated,
    });
  } catch (error) {
    console.error('[UpdateOfficer Error]:', error);
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({
        success: false,
        message: 'This email is already registered to another user in Firebase Auth.',
      });
    }
    if (error.code === 'auth/invalid-email') {
      return res.status(400).json({
        success: false,
        message: 'Invalid email address format.',
      });
    }
    next(error);
  }
};

/**
 * @desc    Reset Subordinate Officer Password directly in Firebase Auth
 * @route   PATCH /api/staff/:id/reset-password
 * @access  Private (super_admin, managing_officer, ward_officer)
 */
const resetOfficerPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const newPassword = req.body.newPassword ?? req.body.password;

    if (!newPassword || typeof newPassword !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'New password is required.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const officer = await User.findById(id);
    if (!officer) {
      return res.status(404).json({ success: false, message: 'Officer not found.' });
    }

    const authCheck = await canManageTarget(req.user, officer);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, message: authCheck.message });
    }

    if (!auth || !officer.firebaseUid) {
      return res.status(500).json({
        success: false,
        message: 'Firebase Admin Auth is not initialized or officer has no linked Firebase UID.',
      });
    }

    await auth.updateUser(officer.firebaseUid, { password: newPassword });

    // Revoke existing refresh tokens so officer re-authenticates cleanly with the new password
    await auth.revokeRefreshTokens(officer.firebaseUid).catch((err) => {
      console.warn('[ResetOfficerPassword] Token revoke warning:', err.message);
    });

    return res.status(200).json({
      success: true,
      message: `Password reset successfully for ${officer.name} (${officer.email}).`,
    });
  } catch (error) {
    console.error('[ResetOfficerPassword Error]:', error);
    if (error.code === 'auth/invalid-password') {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }
    next(error);
  }
};

/**
 * @desc    Soft-Delete & Revoke Officer Account
 * @route   PATCH /api/staff/:id/revoke
 * @access  Private (super_admin, managing_officer, ward_officer)
 */
const revokeOfficer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const officer = await User.findById(id);

    if (!officer) {
      return res.status(404).json({ success: false, message: 'Officer not found.' });
    }

    const authCheck = await canManageTarget(req.user, officer);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, message: authCheck.message });
    }

    // 1. Mark inactive in MongoDB (NEVER hard-delete)
    officer.isActive = false;
    officer.revokedAt = new Date();
    officer.revokedBy = req.user.uid;
    await officer.save();

    // 2. Disable in Firebase Auth & revoke active sessions
    if (auth && officer.firebaseUid) {
      await auth.updateUser(officer.firebaseUid, { disabled: true }).catch((err) => {
        console.warn('[RevokeOfficer] Firebase account disable warning:', err.message);
      });
      await auth.revokeRefreshTokens(officer.firebaseUid).catch(() => {});
    }

    const populated = await User.findById(officer._id)
      .populate('wardId')
      .populate('departmentId');

    return res.status(200).json({
      success: true,
      message: `Officer ${officer.name} access revoked. Historical records and audit logs are preserved.`,
      officer: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Restore / Re-enable Revoked Officer Account
 * @route   PATCH /api/staff/:id/restore
 * @access  Private (super_admin, managing_officer, ward_officer)
 */
const restoreOfficer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const officer = await User.findById(id);

    if (!officer) {
      return res.status(404).json({ success: false, message: 'Officer not found.' });
    }

    const authCheck = await canManageTarget(req.user, officer);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, message: authCheck.message });
    }

    // 1. Re-enable in MongoDB
    officer.isActive = true;
    officer.revokedAt = null;
    officer.revokedBy = null;
    await officer.save();

    // 2. Re-enable in Firebase Auth
    if (auth && officer.firebaseUid) {
      await auth.updateUser(officer.firebaseUid, { disabled: false }).catch((err) => {
        console.warn('[RestoreOfficer] Firebase account enable warning:', err.message);
      });
    }

    const populated = await User.findById(officer._id)
      .populate('wardId')
      .populate('departmentId');

    return res.status(200).json({
      success: true,
      message: `Officer ${officer.name} account has been restored and re-enabled.`,
      officer: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Officer Ticket History & Chronological Audit Timeline
 * @route   GET /api/staff/:id/history
 * @access  Private (super_admin, managing_officer, ward_officer)
 */
const getOfficerHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const officer = await User.findById(id)
      .populate('wardId')
      .populate('departmentId');

    if (!officer) {
      return res.status(404).json({ success: false, message: 'Officer not found.' });
    }

    if (officer.firebaseUid !== req.user.uid) {
      const authCheck = await canManageTarget(req.user, officer);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ success: false, message: authCheck.message });
      }
    }

    let complaintFilter = {};
    if (officer.role === 'ward_officer') {
      complaintFilter = { assignedWardOfficerId: officer._id };
    } else if (officer.role === 'field_officer') {
      complaintFilter = { assignedFieldOfficerId: officer._id };
    } else {
      complaintFilter = {
        $or: [{ assignedWardOfficerId: officer._id }, { assignedFieldOfficerId: officer._id }],
      };
    }

    const assignedTickets = await Complaint.find(complaintFilter)
      .populate('wardId')
      .populate('departmentId')
      .sort({ createdAt: -1 })
      .limit(100);

    const auditLogs = await AuditLog.find({
      $or: [
        { 'performedBy.uid': officer.firebaseUid },
        { 'toUser.uid': officer.firebaseUid },
        { 'fromUser.uid': officer.firebaseUid },
      ],
    })
      .populate('complaintId', 'title status severity address')
      .sort({ timestamp: -1 })
      .limit(200);

    return res.status(200).json({
      success: true,
      officer,
      assignedTicketsCount: assignedTickets.length,
      assignedTickets,
      auditLogsCount: auditLogs.length,
      auditLogs,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOfficer,
  listOfficers,
  revokeOfficer,
  restoreOfficer,
  resetOfficerPassword,
  updateOfficer,
  getOfficerHistory,
  canManageTarget,
  ROLE_RANK,
  CAN_CREATE_ROLE,
};
