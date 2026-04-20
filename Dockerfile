# 构建阶段
FROM node:20-alpine AS build
WORKDIR /app

# 安装pnpm（可选，也可使用npm）
RUN npm install -g pnpm

# 复制package.json和pnpm-lock.yaml
COPY package.json pnpm-lock.yaml* ./

# 安装依赖
RUN pnpm install --frozen-lockfile || npm ci

# 复制源代码
COPY . .

# 构建
RUN pnpm build

# 运行阶段
FROM nginx:alpine
WORKDIR /usr/share/nginx/html

# 复制构建产物
COPY --from=build /app/dist ./dist

# 复制nginx配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]