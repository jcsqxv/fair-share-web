import { User } from 'oidc-client-ts'

export function testUser(token: string, expiresIn = 300): User {
  return new User({
    access_token: token,
    token_type: 'Bearer',
    profile: { sub: 'user', iss: 'issuer', aud: 'client', exp: 0, iat: 0 },
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
  })
}
