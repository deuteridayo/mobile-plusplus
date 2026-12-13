#!/usr/bin/env bash
set -euo pipefail

cert_dir='.local-certs'
hostname="${LAN_HOSTNAME:-$(scutil --get LocalHostName)}"
lan_ip="${LAN_IP:-$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)}"

if [ -z "$lan_ip" ]; then
  echo 'Wi-FiのIPアドレスを取得できませんでした。LAN_IP=192.168.x.x を付けて再実行してください。' >&2
  exit 1
fi

mkdir -p "$cert_dir"
cat > "$cert_dir/openssl.cnf" <<EOF
[req]
distinguished_name = subject
prompt = no
[subject]
CN = ${hostname}.local
[extensions]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @names
[names]
DNS.1 = ${hostname}.local
IP.1 = ${lan_ip}
EOF

openssl genrsa -out "$cert_dir/mobile-cpp-root-ca.key" 2048
openssl req -x509 -new -key "$cert_dir/mobile-cpp-root-ca.key" -sha256 -days 3650 \
  -out "$cert_dir/mobile-cpp-root-ca.crt" -subj '/CN=Mobile CPP LAN Development CA' \
  -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign'
openssl genrsa -out "$cert_dir/mobile-cpp-lan.key" 2048
openssl req -new -key "$cert_dir/mobile-cpp-lan.key" -out "$cert_dir/mobile-cpp-lan.csr" -config "$cert_dir/openssl.cnf"
openssl x509 -req -in "$cert_dir/mobile-cpp-lan.csr" -CA "$cert_dir/mobile-cpp-root-ca.crt" \
  -CAkey "$cert_dir/mobile-cpp-root-ca.key" -CAcreateserial -out "$cert_dir/mobile-cpp-lan.crt" \
  -days 825 -sha256 -extfile "$cert_dir/openssl.cnf" -extensions extensions
rm "$cert_dir/mobile-cpp-lan.csr" "$cert_dir/mobile-cpp-root-ca.srl"

echo "証明書を作成しました。iPhoneへ $cert_dir/mobile-cpp-root-ca.crt を渡してインストールし、"
echo '設定 > 一般 > 情報 > 証明書信頼設定 で Mobile CPP LAN Development CA を有効にしてください。'
echo "その後、npm run dev:lan:https を実行し、https://${hostname}.local:3000/ を開いてください。"
