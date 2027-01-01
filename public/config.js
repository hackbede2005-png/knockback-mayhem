// Cau hinh dia chi Server Multiplayer Online (Render.com - Singapore)
// - Khi chay local (localhost:3000 hoac LAN / Radmin VPN), game tu dong dung server local.
// - Khi chay tren Cloudflare Pages, game tu dong ket noi WebSocket toi server Singapore (ping thap):
window.KM_CONFIG = {
  BACKEND_URL: 'https://knockback-mayhem-sg.onrender.com'
};
