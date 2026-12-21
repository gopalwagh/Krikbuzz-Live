
import { signupSchema, loginSchema } from "./auth.validation.js";
import { 
  signupService,
  loginService,
  refreshSessionService,
  logoutService, 
} from "./auth.service.js";

import { 
  ApiError, 
  ApiResponse 
} from "../../utils/api.utils.js";

import { REFRESH_TOKEN_MAX_AGE } from "../../utils/token.utils.js";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/auth",
};

const setRefreshCookie = (res, token) => {
  res.cookie("refreshToken", token, {
    ...cookieOptions,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie("refreshToken", cookieOptions);
};

export const signup = async (req, res) => {
  const validation = signupSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(
      400,
      validation.error.issues[0].message
    );
  }

  const session = await signupService(validation.data);

  setRefreshCookie(res, session.refreshToken);

  return res.status(201).json(
    new ApiResponse(
      201,
      { 
        user: session.user,
        token : session.accessToken
      },
      "Account created successfully"
    )
  );
};

// login controller 
export const login = async(req,res) => {
  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(400, validation.error.issues[0].message);
  }

  const session = await loginService(validation.data);

  setRefreshCookie(res, session.refreshToken);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        user: session.user,
        token: session.accessToken,
      },
      "Login successfull"
    )
  );
};

export const refreshToken = async (req, res) => {
  const oldRefreshToken = req.cookies.refreshToken;

  if (!oldRefreshToken) {
    throw new ApiError(401, "Refresh token missing");
  }

  const session = await refreshSessionService(oldRefreshToken);

  setRefreshCookie(res, session.refreshToken);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        user: session.user,
        token: session.accessToken,
      },
      "Token refresh successfully"
    )
  );
};

// logout 
export const logout = async(req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if(refreshToken){
    await logoutService(refreshToken);
  }

  clearRefreshCookie(res);

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      "Logout successful",
    )
  )
}