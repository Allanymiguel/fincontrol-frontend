export interface LoginRequest {
  email: string;
  senha: string;
}

// Resposta de /auth/login e /auth/refresh (tempo em segundos). O refresh token nao aparece: o back o
// guarda num cookie HttpOnly.
export interface TokenResponse {
  accessToken: string;
  expiresIn: number;
}
