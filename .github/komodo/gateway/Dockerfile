FROM ubuntu:24.04
LABEL org.opencontainers.image.source="https://github.com/moyuuuuuuuuuuu/tooldeck"
LABEL org.opencontainers.image.description="Isolated ZeroTier TLS gateway for Komodo deployments; no production configuration included"
ARG ZEROTIER_VERSION=1.16.2
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates gnupg nginx-light iptables iproute2 jq tini curl \
    && rm -rf /var/lib/apt/lists/*
COPY zerotier-signing-key.asc /tmp/zerotier-signing-key.asc
RUN gpg --dearmor --output /usr/share/keyrings/zerotier.gpg /tmp/zerotier-signing-key.asc \
    && printf '%s\n' 'deb [signed-by=/usr/share/keyrings/zerotier.gpg] https://download.zerotier.com/debian/noble noble main' > /etc/apt/sources.list.d/zerotier.list \
    && apt-get update && apt-get install -y --no-install-recommends zerotier-one=${ZEROTIER_VERSION} \
    && rm -rf /var/lib/apt/lists/* /tmp/zerotier-signing-key.asc
COPY entrypoint.sh /usr/local/bin/komodo-network-gateway
COPY nginx.conf /etc/nginx/nginx.conf
RUN chmod 0755 /usr/local/bin/komodo-network-gateway
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/komodo-network-gateway"]
