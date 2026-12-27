import User from '../models/User.js';

// @desc    Get all users
// @route   GET /api/users
// @access  Private (Police only)
export const getUsers = async (req, res, next) => {
  try {
    const { role } = req.query;
    const filter = {};
    if (role) filter.role = role;

    const users = await User.find(filter)
      .select('-password')
      .populate('assignedCheckpoint', 'checkpointName checkpointCode location')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: users.length,
      users,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create new user account (Staff, Rescue, or Police)
// @route   POST /api/users
// @access  Private (Police only)
export const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role, assignedCheckpoint, badgeNumber, contactPhone } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User with this email already exists' });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role: role || 'checkpoint',
      assignedCheckpoint: assignedCheckpoint || null,
      badgeNumber: badgeNumber || '',
      contactPhone: contactPhone || '',
      isActive: true,
    });

    const populatedUser = await User.findById(user._id)
      .select('-password')
      .populate('assignedCheckpoint', 'checkpointName checkpointCode location');

    res.status(201).json({
      success: true,
      message: `User account created successfully for ${name} (${role})`,
      user: populatedUser,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update user account
// @route   PUT /api/users/:id
// @access  Private (Police only)
export const updateUser = async (req, res, next) => {
  try {
    const { name, email, role, assignedCheckpoint, badgeNumber, contactPhone, isActive, password } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) user.name = name;
    if (email) user.email = email.toLowerCase();
    if (role) user.role = role;
    if (assignedCheckpoint !== undefined) user.assignedCheckpoint = assignedCheckpoint || null;
    if (badgeNumber !== undefined) user.badgeNumber = badgeNumber;
    if (contactPhone !== undefined) user.contactPhone = contactPhone;
    if (isActive !== undefined) user.isActive = isActive;
    if (password) user.password = password;

    await user.save();

    const populatedUser = await User.findById(user._id)
      .select('-password')
      .populate('assignedCheckpoint', 'checkpointName checkpointCode location');

    res.json({
      success: true,
      message: 'User updated successfully',
      user: populatedUser,
    });
  } catch (err) {
    next(err);
  }
};
