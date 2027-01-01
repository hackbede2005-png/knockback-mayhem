// Cau hinh dia chi Server Multiplayer Online (Cloudflare Workers + Durable Objects - APAC Edge)
// - Khi chay local (localhost:3000 hoac LAN / Radmin VPN), game tu dong dung server local.
// - Khi chay tren Cloudflare Pages, game tu dong ket noi WebSocket toi Cloudflare Edge (ping sieu thap, 0 ngu dong):
window.KM_CONFIG = {
  BACKEND_URL: 'https://knockback-mayhem-ws.hackbede2005.workers.dev'
};
