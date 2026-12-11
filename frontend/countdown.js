// BONUS: Countdown timer
// The page asks the SERVER how many seconds are left (GET /countdown).
// It does not use the computer's date, so changing the computer clock
// does not change the countdown.

const countdownBox = document.getElementById('countdown');
let secondsLeft = 0;

// Turns seconds into "Xd Xh Xm Xs"
const formatTime = (totalSeconds) => {
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${days}d ${hours}h ${minutes}m ${seconds}s`;
};

const showCountdown = () => {
    if (secondsLeft <= 0) {
        countdownBox.textContent = 'Out now in Egyptian cinemas!';
    } else {
        countdownBox.textContent = formatTime(secondsLeft);
    }
};

// Get the time left from the server
const loadCountdown = async () => {
    try {
        const response = await fetch(`${API}/countdown`);
        const data = await response.json();
        secondsLeft = data.secondsLeft;
        showCountdown();
    } catch (error) {
        countdownBox.textContent = 'Countdown unavailable';
    }
};

loadCountdown();

// Every second, take one second off and show it
setInterval(() => {
    if (secondsLeft > 0) {
        secondsLeft = secondsLeft - 1;
    }
    showCountdown();
}, 1000);

// Every minute, ask the server again so the page stays exact
setInterval(loadCountdown, 60000);
