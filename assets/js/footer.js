(() => {
  const copy = document.querySelector(".copy-email");
  const status = document.querySelector(".copy-status");
  const email = document.querySelector(".email-actions a").href.slice("mailto:".length);
  let timer;

  copy.hidden = false;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(email);
      clearTimeout(timer);
      status.textContent = "Copied";
      timer = setTimeout(() => { status.textContent = ""; }, 1800);
    } catch {
      window.prompt("Copy email address", email);
    }
  });

  // Keep the standard scheduling links usable without dialog support.
  if (typeof HTMLDialogElement === "undefined") return;

  const booking = document.createElement("dialog");
  booking.className = "booking";
  booking.setAttribute("aria-labelledby", "booking-title");
  booking.innerHTML = `
    <div class="booking-panel">
      <div class="booking-bar">
        <h2 id="booking-title"><i class="bi bi-calendar3" aria-hidden="true"></i>30-minute call</h2>
        <a target="_blank" rel="noopener">Open Calendly <span class="link-arrow" aria-hidden="true">↗</span></a>
        <button type="button" aria-label="Close scheduler" autofocus><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>
      <div class="booking-body">
        <p role="status">Loading availability…</p>
      </div>
    </div>`;
  document.body.append(booking);

  const body = booking.querySelector(".booking-body");
  const message = body.querySelector("p");
  const external = booking.querySelector("a");
  let fallbackTimer;

  function openBooking(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.currentTarget;
    const url = new URL(link.href);
    url.searchParams.set("embed_domain", location.hostname);
    url.searchParams.set("embed_type", "Inline");
    url.searchParams.set("hide_event_type_details", "1");
    url.searchParams.set("background_color", "101116");
    url.searchParams.set("text_color", "f2f4ff");
    url.searchParams.set("primary_color", "89afff");
    external.href = link.href;
    booking.showModal();
    event.preventDefault();

    // Create the third-party frame only when the visitor requests it.
    const frame = document.createElement("iframe");
    frame.title = "Schedule a 30-minute call with Shrenik Jain";
    message.textContent = "Loading availability…";
    fallbackTimer = setTimeout(() => {
      message.textContent = "Taking a while? Use Open Calendly above.";
    }, 10000);
    frame.addEventListener("load", () => {
      if (!frame.isConnected) return;
      clearTimeout(fallbackTimer);
      message.textContent = "";
      frame.classList.add("loaded");
    }, { once: true });
    frame.src = url.href;
    body.append(frame);
  }

  booking.querySelector("button").addEventListener("click", () => booking.close());
  booking.addEventListener("click", event => {
    if (event.target === booking) booking.close();
  });
  booking.addEventListener("close", () => {
    clearTimeout(fallbackTimer);
    body.querySelector("iframe")?.remove();
  });
  document.querySelectorAll("[data-schedule]").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", openBooking);
  });
})();
