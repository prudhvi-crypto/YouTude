
const API_URL = "https://prudhvi-youtude-api-2026.onrender.com/api";

const videoContainer = document.getElementById("videoContainer");
const searchInput = document.getElementById("searchInput");
const noResults = document.getElementById("noResults");

async function loadVideos(query = "", category = "All") {
    try {
        const params = new URLSearchParams({
            q: query,
            category: category
        });

        const response = await fetch(`${API_URL}/videos?${params}`);

        if (!response.ok) {
            throw new Error("Failed to fetch videos");
        }

        const data = await response.json();

        displayVideos(data.videos);

    } catch (error) {
        console.error("Video loading error:", error);
        videoContainer.innerHTML = "<p>Unable to load videos.</p>";
    }
}

function displayVideos(videos) {
    videoContainer.innerHTML = "";

    noResults.style.display = videos.length ? "none" : "block";

    videos.forEach(video => {
        const card = document.createElement("div");
        card.className = "video-card";

        card.innerHTML = `
            <img src="${video.thumb}" class="rounded-xl w-full">

            <h3 class="font-bold mt-3">${video.title}</h3>

            <p class="text-gray-400 text-sm">${video.channel}</p>

            <p class="text-gray-400 text-sm">${video.views}</p>

            <p class="text-gray-400 text-sm">${video.duration}</p>
        `;

        videoContainer.appendChild(card);
    });
}

function searchVideos() {
    loadVideos(searchInput.value.trim());
}

searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        searchVideos();
    }
});

document.querySelectorAll(".category-btn").forEach(button => {
    button.addEventListener("click", () => {
        loadVideos(searchInput.value.trim(), button.innerText.trim());
    });
});

// Load videos when page opens
loadVideos();
