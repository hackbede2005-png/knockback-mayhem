// Cau hinh dia chi Server Multiplayer Online (Render.com)
// - Khi chay local (localhost:3000 hoac LAN / Radmin VPN), game tu dong dung server local.
// - Khi chay tren Cloudflare Pages, game tu dong ket noi WebSocket toi Render server ben duoi:
window.KM_CONFIG = {
  BACKEND_URL: 'https://knockback-mayhem-server.onrender.com'
};
