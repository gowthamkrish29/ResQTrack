import jwt from 'jsonwebtoken';

export const generateToken = (id, role) => {
  return jwt.sign(
    { id, role },
    process.env.JWT_SECRET || 'resqtrack_secure_jwt_key_987654321_secret',
    { expiresIn: '30d' }
  );
};
