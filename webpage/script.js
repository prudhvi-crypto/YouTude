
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
