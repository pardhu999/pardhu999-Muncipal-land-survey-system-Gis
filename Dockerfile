# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Production stage - Nginx
FROM nginx:1.27-alpine AS runner

# Remove default config and add SPA-friendly config
RUN rm /etc/nginx/conf.d/default.conf

RUN printf 'server {\n\
    listen       80;\n\
    server_name  _;\n\
\n\
    root   /usr/share/nginx/html;\n\
    index  index.html;\n\
\n\
    location / {\n\
        try_files $uri $uri/ /index.html;\n\
    }\n\
\n\
    # Optional: proxy API calls to a backend service inside the cluster.\n\
    # Update \"backend-service\" to your actual service name or remove this block\n\
    # if the frontend talks directly to a public API.\n\
    # location /api/ {\n\
    #     proxy_pass http://backend-service;\n\
    # }\n\
\n\
    access_log  /var/log/nginx/access.log  main;\n\
    error_log   /var/log/nginx/error.log warn;\n\
}\n' > /etc/nginx/conf.d/default.conf

# Copy built assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Expose port
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
