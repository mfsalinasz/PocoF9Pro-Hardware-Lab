(() => {
  const saved = localStorage.getItem("poco-lab-theme");
  if (saved === "light") document.documentElement.classList.add("light");

  const btn = document.getElementById("btn-theme-toggle");
  if (!btn) return;

  const syncLabel = () => {
    btn.textContent = document.documentElement.classList.contains("light")
      ? "Modo oscuro"
      : "Modo claro";
  };

  syncLabel();
  btn.addEventListener("click", () => {
    document.documentElement.classList.toggle("light");
    localStorage.setItem(
      "poco-lab-theme",
      document.documentElement.classList.contains("light") ? "light" : "dark"
    );
    syncLabel();
    window.dispatchEvent(new Event("themechange"));
  });
})();
