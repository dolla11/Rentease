async function getTrips() {
    const result = document.getElementById('result');
    result.innerHTML = '<p class="placeholder">Loading trips...</p>';

    try {
        const response = await fetch(`${API}/trips`, {
            method: 'GET',
            credentials: 'include'
        });

        // Not logged in -> send the user to login
        if (response.status === 401) {
            result.innerHTML = `
                <p class="placeholder">
                    Please <a href="login.html">log in</a> or
                    <a href="signup.html">sign up</a> to view our trips.
                </p>`;
            return;
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Failed to fetch trips');
        }

        if (!data.data || data.data.length === 0) {
            result.innerHTML = '<p class="placeholder">No trips available.</p>';
            return;
        }

        result.innerHTML = '';

        data.data.forEach(trip => {
            console.log(trip);
            const card = document.createElement('div');
            card.className = 'trip-card';
            card.innerHTML = `
                <h3>${esc(trip.destination)}</h3>
                <p><strong>Trip ID:</strong> ${esc(trip.id)}</p>
                <p><strong>Country:</strong> ${esc(trip.country)}</p>
                <p class="price">$${Number(trip.cost).toFixed(2)}</p>
            `;
            result.appendChild(card);
        });

    } catch (error) {
        const msg = error instanceof TypeError
            ? 'Cannot connect to server. Is the backend running?'
            : error.message;
        result.innerHTML = `<p class="error">${esc(msg)}</p>`;
        console.error('Error fetching trips:', error);
    }
}
