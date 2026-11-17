const navItems = document.querySelectorAll(".nav-item");
const views = document.querySelectorAll(".page-content[id^='view-']");
const crumbCurrent = document.getElementById("crumbCurrent");
const sidebar = document.getElementById("sidebar");
const menuButton = document.getElementById("menuButton");

function showView(name) {
  views.forEach((view) => {
    view.hidden = view.id !== `view-${name}`;
  });
  navItems.forEach((item) => {
    const active = item.dataset.view === name;
    item.classList.toggle("active", active);
    item.setAttribute("aria-current", active ? "page" : "false");
  });
  const activeItem = document.querySelector(`.nav-item[data-view="${name}"]`);
  if (activeItem && crumbCurrent) crumbCurrent.textContent = activeItem.textContent.trim();
  sidebar?.classList.remove("open");
}

navItems.forEach((item) => {
  item.addEventListener("click", () => showView(item.dataset.view));
});

menuButton?.addEventListener("click", () => {
  sidebar?.classList.toggle("open");
});

document.addEventListener("click", (event) => {
  if (window.innerWidth <= 760 && sidebar?.classList.contains("open") &&
      !sidebar.contains(event.target) && !menuButton?.contains(event.target)) {
    sidebar.classList.remove("open");
  }
});

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();
