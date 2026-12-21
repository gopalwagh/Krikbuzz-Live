
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/api.utils.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} from "../../utils/token.utils.js";

// Signup
export const signupService = async ({ name, email, password }) => {
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new ApiError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  let user;

  try {
    user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "FAN",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw new ApiError(409, "Email already registered");
    }
    throw error;
  }

  return createAuthSession(user);
};

// Login
export const loginService = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password");
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };

  return createAuthSession(safeUser);
};

// Create auth session
const createAuthSession = async (user) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  const decoded = jwtDecodeExpiry(refreshToken);

  await prisma.$transaction(async (tx) => {
    // Revoke all previous active refresh tokens
    await tx.refreshToken.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    // Create only one new active refresh token
    await tx.refreshToken.create({
      data: {
        tokenHash: hashToken(refreshToken),
        userId: user.id,
        expiresAt: new Date(decoded.exp * 1000),
      },
    });
  });

  return {
    user,
    accessToken,
    refreshToken,
  };
};

// Refresh token rotation
export const refreshSessionService = async (refreshToken) => {
  const tokenHash = hashToken(refreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !storedToken ||
    storedToken.revokedAt ||
    storedToken.expiresAt <= new Date()
  ) {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  const user = storedToken.user;

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };

  const newAccessToken = generateAccessToken(safeUser);
  const newRefreshToken = generateRefreshToken(safeUser);

  const decoded = jwtDecodeExpiry(newRefreshToken);

  await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: {
        id: storedToken.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (revoked.count !== 1) {
      throw new ApiError(401, "Refresh token already used");
    }

    await tx.refreshToken.create({
      data: {
        tokenHash: hashToken(newRefreshToken),
        userId: user.id,
        expiresAt: new Date(decoded.exp * 1000),
      },
    });
  });

  return {
    user: safeUser,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

// Logout
export const logoutService = async (refreshToken) => {
  if (!refreshToken) return;

  await prisma.refreshToken.updateMany({
    where: {
      tokenHash: hashToken(refreshToken),
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
};


const jwtDecodeExpiry = (token) => {
  const decoded = jwt.decode(token);

  if (!decoded || !decoded.exp) {
    throw new ApiError(500, "Unable to read refresh token expiry");
  }

  return decoded;
};