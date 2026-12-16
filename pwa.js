(() => {
    const badge = document.getElementById("offlineStatus");
    if (!badge) return;
    let installed = false;
    let failed = false;
    function show() {
        badge.classList.toggle("ready", installed);
        badge.style.display = installed ? "none" : "";
        badge.textContent = installed
            ? (navigator.onLine ? "✓ Готово к работе без интернета" : "✓ Автономный режим")
            : failed ? "Автономная версия не загружена. Обновите страницу при наличии интернета."
            : "Подготовка автономной версии…";
    }
    if (!("serviceWorker" in navigator) || !window.isSecureContext) {
        badge.textContent = "Для установки автономной версии нужен HTTPS";
        return;
    }
    window.addEventListener("online", show);
    window.addEventListener("offline", show);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
        installed = Boolean(navigator.serviceWorker.controller);
        failed = false;
        show();
    });
    installed = Boolean(navigator.serviceWorker.controller);
    show();
    navigator.serviceWorker.register("./sw.js", {scope:"./",updateViaCache:"none"})
        .then(reg => {
            function track(worker) {
                if (!worker) return;
                worker.addEventListener("statechange", () => {
                    if (worker.state === "redundant" && !installed) {
                        failed = true;
                        show();
                    }
                });
            }
            track(reg.installing);
            reg.addEventListener("updatefound", () => track(reg.installing));
            if (reg.active && navigator.serviceWorker.controller) {
                installed = true; show();
            }
        }).catch(error => {
            console.error("Ошибка автономной установки", error);
            failed = true;
            show();
        });
})();
