FROM oven/bun:1-alpine AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

ARG VITE_API_URL
ARG VITE_COGNITO_DOMAIN
ARG VITE_COGNITO_CLIENT_ID
ARG VITE_REDIRECT_URI
ARG VITE_LOGOUT_REDIRECT_URI
ARG VITE_COGNITO_SCOPES

ENV VITE_API_URL=$VITE_API_URL \
    VITE_COGNITO_DOMAIN=$VITE_COGNITO_DOMAIN \
    VITE_COGNITO_CLIENT_ID=$VITE_COGNITO_CLIENT_ID \
    VITE_REDIRECT_URI=$VITE_REDIRECT_URI \
    VITE_LOGOUT_REDIRECT_URI=$VITE_LOGOUT_REDIRECT_URI \
    VITE_COGNITO_SCOPES=$VITE_COGNITO_SCOPES

RUN bun run build

FROM nginx:alpine AS runtime

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
