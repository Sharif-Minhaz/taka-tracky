# AWS Cognito Integration

Taka Tracky uses AWS Cognito Hosted UI with the Authorization Code + PKCE
flow. The frontend never handles user passwords directly — Cognito renders the
sign-in page and redirects back with an authorization code that the client
exchanges for tokens.

## Authentication flow

1. The user clicks **Sign in with Cognito**. The client generates a PKCE
   `code_verifier`, derives the `code_challenge`, stores the verifier in
   `sessionStorage`, and redirects the browser to
   `${COGNITO_DOMAIN}/login?...`.
2. Cognito renders its Hosted UI. The user signs in with email/password or
   clicks **Continue with Google**.
3. Cognito redirects back to `VITE_REDIRECT_URI` with `?code=...&state=...`.
4. `AuthCallback` verifies the state, POSTs to `${COGNITO_DOMAIN}/oauth2/token`
   with the code and PKCE verifier, and stores `id_token`, `access_token`,
   and `refresh_token` in `sessionStorage`.
5. Every API request attaches `Authorization: Bearer <id_token>`. The backend
   verifies the token against Cognito's JWKS endpoint.
6. When a token is about to expire, the client POSTs to the token endpoint
   again using the refresh token. If the refresh fails, the tokens are
   cleared and the user is sent to `/login`.

## Backend token validation

`src/middleware/auth.js` performs:

- `jwt.decode(token, { complete: true })` to read the `kid` header.
- `jwksClient.getSigningKey(kid)` to fetch the matching RSA public key
  (cached for 10 minutes by `jwks-rsa`).
- `jwt.verify(token, publicKey, { algorithms: ["RS256"], issuer, audience })`
  with `issuer = https://cognito-idp.${region}.amazonaws.com/${userPoolId}`
  and `audience = ${clientId}`.
- Checks `payload.token_use === "id"` (we send the ID token, not the access
  token).
- Attaches `req.user = { sub, email, username }`.

Failures surface as 401 responses with codes `UNAUTHENTICATED`,
`TOKEN_EXPIRED`, or `INVALID_TOKEN`.

## One-time AWS setup

Perform these steps in the AWS Console (or via IaC if you prefer):

### 1. Create the user pool

1. Open Cognito → **Create user pool**.
2. **Sign-in experience**: allow **Email** only. Skip username alias.
3. **Security requirements**: keep defaults; require email verification.
4. **Message delivery**: use Cognito-managed email for development.
5. **Integrate your app**:
   - User pool name: `taka-tracky`.
   - App client name: `taka-tracky-web`.
   - Client type: **Public client**.
   - Do **not** generate a client secret.
   - Authentication flows: enable **ALLOW_USER_SRP_AUTH** and
     **ALLOW_REFRESH_TOKEN_AUTH**.

### 2. Configure the Hosted UI domain

1. In the user pool, go to **App integration** → **Domain**.
2. Choose **Cognito domain**, pick a prefix like `taka-tracky-dev`, and save.
   Your domain is `https://taka-tracky-dev.auth.<region>.amazoncognito.com`.

### 3. Configure the app client

Under **App integration** → your app client → **Edit hosted UI**:

- **Allowed callback URLs**: `http://localhost:5173/auth/callback`
  (add your production URL later).
- **Allowed sign-out URLs**: `http://localhost:5173/login`.
- **Identity providers**: **Cognito user pool** (plus **Google** once step 4
  is complete).
- **OAuth grant types**: **Authorization code grant** only.
- **OpenID Connect scopes**: `openid`, `email`, `profile`.

### 4. Add Google as an identity provider

1. In the Google Cloud Console create an OAuth 2.0 Web client. Authorized
   redirect URI:
   `https://taka-tracky-dev.auth.<region>.amazoncognito.com/oauth2/idpresponse`.
2. Copy the client ID and client secret.
3. In Cognito, **Sign-in experience** → **Federated identity provider sign-in**
   → **Add identity provider** → **Google**. Paste the client ID, client
   secret, authorize scopes (`profile email openid`), and map attributes:
   - `email` → `email`
   - `username` → `sub`
4. In the app client's **Hosted UI** settings, tick **Google** under
   allowed identity providers.

### 5. Wire the environment

Copy the output values into `server/.env` and `client/.env`:

```
COGNITO_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx

VITE_COGNITO_DOMAIN=https://taka-tracky-dev.auth.us-east-1.amazoncognito.com
VITE_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_REDIRECT_URI=http://localhost:5173/auth/callback
VITE_LOGOUT_REDIRECT_URI=http://localhost:5173/login
VITE_COGNITO_SCOPES=openid email profile
```

## Security notes

- Tokens live in `sessionStorage`, which is cleared when the tab closes. This
  is intentional — it blocks persistence across sessions if the user forgets
  to sign out on a shared device.
- The client never sees AWS credentials. All privileged actions go through
  the backend, which uses IAM credentials with the minimum required S3
  permissions.
- The JWKS public keys are cached with a short TTL so that key rotation in
  Cognito propagates quickly.
