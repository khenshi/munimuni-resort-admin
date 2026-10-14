export interface CurrentUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  permissions: string[];
  mustChangePassword: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: CurrentUser;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateOwnProfileInput {
  firstName?: string;
  lastName?: string;
}

export interface VerifyPasswordResetOtpInput {
  email: string;
  otp: string;
}

export interface PasswordResetTokenResponse {
  resetToken: string;
  expiresAt: string;
}

export interface ResetPasswordInput {
  resetToken: string;
  newPassword: string;
}
