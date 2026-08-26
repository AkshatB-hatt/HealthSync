import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

/*
  FILE PURPOSE:
  Provides cryptographic helpers for password hashing, password comparisons,
  and JWT session token signing/verifications.

  WHY IT EXISTS:
  Password security is a critical production requirement. We must never store raw, plain-text
  passwords. We use bcrypt (which runs thousands of hashing cycles, introducing salt) to secure
  stored credentials. JWT (JSON Web Tokens) are signed with a server-only secret key, ensuring that
  the client session state cannot be tampered with.

  NEXT.JS ROLE:
  This module runs strictly on the server (Server Actions and Route Handlers) and utilizes the
  `AUTH_SECRET` environment variable to encrypt/decrypt tokens. It should never be imported on the client.

  DATA FLOW:
  Registration: Plain Password -> hashPassword() -> passwordHash String -> MongoDB
  Login: Input Password + DB Hash -> comparePasswords() -> Validated Boolean
  Session Start: User ID + Email -> signToken() -> JWT Cookie Token
  Request Verification: JWT Cookie -> verifyToken() -> Decoded User Payload
*/

const JWT_SECRET = process.env.AUTH_SECRET || 'supersecretjwtkeyforhealthsync2026';

/**
  Hashes a raw password using bcryptjs with a standard work-factor cost of 10.
  @param password The raw password to hash.
  @returns A promise resolving to the salted hash string.
*/
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
  Compares a raw password input against a stored bcrypt hash.
  @param password The plain text password input.
  @param hash The secure hashed string from the database.
  @returns A promise resolving to a boolean indicating a match.
*/
export async function comparePasswords(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
  Generates a signed JSON Web Token containing the user identity payload.
  @param payload The data to seal in the token (userId and email).
  @returns The signed token string.
*/
export function signToken(payload: { userId: string; email: string }): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

/**
  Verifies a JSON Web Token and decodes its payload.
  @param token The signed JWT string.
  @returns The decoded payload if valid, or null.
*/
export function verifyToken(token: string): { userId: string; email: string } | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; email: string };
    return {
      userId: decoded.userId,
      email: decoded.email
    };
  } catch (err) {
    return null;
  }
}
