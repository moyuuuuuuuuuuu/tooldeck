#!/bin/bash
set -euo pipefail
umask 077
network=154a350c86e6dc8f
gateway=10.171.27.10
state=/var/lib/zerotier-one
mkdir -p "$state/networks.d"
test -s "$state/identity.secret"
test -r /certs/server.key
# These rules apply only inside this container's network namespace.
# No packets are routed from the overlay into Docker or the NAS LAN.
iptables -P FORWARD DROP
iptables -N KOMODO_ZT
iptables -A KOMODO_ZT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
for client in 10.171.27.20 10.171.27.21 10.171.27.22 10.171.27.23; do
  iptables -A KOMODO_ZT -s "$client" -p tcp --dport 9443 -j ACCEPT
done
iptables -A KOMODO_ZT -j DROP
iptables -I INPUT 1 -i zt+ -j KOMODO_ZT
printf '%s\n' '{"settings":{"portMappingEnabled":false}}' > "$state/local.conf"
printf '%s\n' 'allowManaged=1' 'allowGlobal=0' 'allowDefault=0' 'allowDNS=0' > "$state/networks.d/$network.local.conf"
touch "$state/networks.d/$network.conf"
zerotier-one "$state" &
zt_pid=$!
nginx_pid=''
stop() {
  if [[ -n "$nginx_pid" ]]; then kill -TERM "$nginx_pid" 2>/dev/null || true; fi
  kill -TERM "$zt_pid" 2>/dev/null || true
  wait || true
}
trap stop EXIT
trap 'exit 0' TERM INT
ready=false
for attempt in $(seq 1 180); do
  kill -0 "$zt_pid"
  if zerotier-cli -D"$state" -j listnetworks 2>/dev/null | jq -e --arg id "$network" --arg ip "$gateway/24" 'any(.[]; .id == $id and .status == "OK" and (.assignedAddresses | index($ip)))' >/dev/null; then
    ready=true
    break
  fi
  sleep 2
done
if [[ "$ready" != true ]]; then echo 'ZeroTier authorization or fixed address is missing' >&2; exit 1; fi
nginx -t
nginx -g 'daemon off;' &
nginx_pid=$!
echo 'Komodo deployment gateway ready; TLS 9443 only, forwarding disabled'
wait -n "$zt_pid" "$nginx_pid"
exit 1
