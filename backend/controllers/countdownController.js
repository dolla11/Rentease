// BONUS: Countdown timer for Avengers: Doomsday in Egypt
// The release time is fixed on the server: 17 December 2026, 00:00 Cairo time (UTC+2).
// The server uses ITS OWN clock to work out the time left, so the answer
// is correct even if the user's computer shows the wrong date or time.
const RELEASE_DATE = new Date('2026-12-17T00:00:00+02:00');

// GET /countdown  (public)
const getCountdown = (req, res) => {
    const now = new Date(); // the server's clock, not the browser's

    // Milliseconds left, never below zero (after the release it stays 0)
    const msLeft = Math.max(RELEASE_DATE.getTime() - now.getTime(), 0);
    const secondsLeft = Math.floor(msLeft / 1000);

    return res.status(200).json({
        movie: "Avengers: Doomsday",
        country: "Egypt",
        releaseDate: RELEASE_DATE.toISOString(),
        serverTime: now.toISOString(),
        secondsLeft: secondsLeft,
        days: Math.floor(secondsLeft / 86400),
        hours: Math.floor((secondsLeft % 86400) / 3600),
        minutes: Math.floor((secondsLeft % 3600) / 60),
        seconds: secondsLeft % 60
    });
};

module.exports = { getCountdown };
