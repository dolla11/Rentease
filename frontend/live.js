// Live notifications over a WebSocket (wss://), using the browser's built-in WebSocket.
// The server checks the same jwt cookie as the REST API before accepting the connection.

// Shows a small notification in the bottom-right corner for 6 seconds
function showToast(text) {
  const box = document.getElementById('toastBox');
  if (!box) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = text;
  box.appendChild(toast);

  setTimeout(() => toast.remove(), 6000);
}

// Opens the connection and calls onEvent(eventObject) for every message.
// If the connection drops, it tries again after 5 seconds.
function connectLive(onEvent) {
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const socket = new WebSocket(`${protocol}://${window.location.host}/ws`);

  socket.addEventListener('open', () => {
    const dot = document.getElementById('liveDot');
    if (dot) dot.classList.add('on');
  });

  socket.addEventListener('message', (message) => {
    try {
      onEvent(JSON.parse(message.data));
    } catch (err) {
      console.error('Bad live message', err);
    }
  });

  socket.addEventListener('close', () => {
    const dot = document.getElementById('liveDot');
    if (dot) dot.classList.remove('on');
    setTimeout(() => connectLive(onEvent), 5000);
  });
}
