FROM node:22-alpine

WORKDIR /workspace/app

RUN apk add --no-cache \
    curl \
    mariadb-client \
    bash \
    openssl \
    git

RUN npm install -g pnpm

RUN curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl" \
    && chmod +x kubectl \
    && mv kubectl /usr/local/bin/kubectl

RUN curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 \
    | HELM_INSTALL_DIR=/usr/local/bin bash
