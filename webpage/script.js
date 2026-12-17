
function searchVideos() {

    let input = document.getElementById("searchInput").value.toLowerCase();

    let videos = document.querySelectorAll(".video-card");

    let count = 0;

    videos.forEach(function(video) {

        let title = video.querySelector("h3").innerText.toLowerCase();

        if (title.includes(input)) {
            video.style.display = "block";
            count++;
        } else {
            video.style.display = "none";
        }

    });

    document.getElementById("noResults").style.display =
        count === 0 ? "block" : "none";
}
function toggleLike(button) {

    let countElement = button.querySelector(".like-count");

    let count = Number(countElement.innerText);

    if (button.classList.contains("liked")) {

        count--;
        button.classList.remove("liked");
        button.innerHTML = `👍 Like <span class="like-count">${count}</span>`;

    } else {

        count++;
        button.classList.add("liked");
        button.innerHTML = `❤️ Liked <span class="like-count">${count}</span>`;

    }
}