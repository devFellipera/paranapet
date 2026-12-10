
(() => {
    "use strict";

    // =========================================
    // CAMINHO BASE DO PROJETO
    // =========================================

    const path = window.location.pathname;

    const basePath =
        path.includes("/catalogo/") || path.includes("/bd/")
            ? "../"
            : "./";

    // =========================================
    // CARREGAR ARQUIVOS HTML
    // =========================================

    async function loadHTML(file, selector, position = "beforeend") {
        const element = document.querySelector(selector);

        if (!element) return;

        try {
            const response = await fetch(basePath + file);

            if (!response.ok) {
                throw new Error(`Erro ${response.status} ao carregar ${file}`);
            }

            const html = await response.text();

            // Arquivos destinados ao HEAD
            if (position === "head") {
                document.head.insertAdjacentHTML("beforeend", html);
                return;
            }

            const parser = new DOMParser();
            const doc = parser.parseFromString(html, "text/html");

            // Corrigir links automaticamente
            doc.querySelectorAll("[data-link]").forEach(link => {
                link.setAttribute("href", basePath + link.dataset.link);
                link.removeAttribute("data-link");
            });

            // Corrigir imagens automaticamente
            doc.querySelectorAll("[data-src]").forEach(img => {
                img.setAttribute("src", basePath + img.dataset.src);
                img.removeAttribute("data-src");
            });

            element.insertAdjacentHTML(position, doc.body.innerHTML);

        } catch (error) {
            console.error("Erro nos includes:", error);
        }
    }

    // =========================================
    // FAVICON - LOGO PARANÁ PETSHOP
    // =========================================

    function loadFavicon() {
        // Evita adicionar vários favicons
        document.querySelectorAll('link[rel="icon"]').forEach(icon => {
            icon.remove();
        });

        const favicon = document.createElement("link");

        favicon.rel = "icon";
        favicon.type = "image/jpeg";
        favicon.href = basePath + "img/logo.jpg";

        document.head.appendChild(favicon);
    }

    // =========================================
    // INICIALIZAÇÃO
    // =========================================

    async function init() {

        await loadHTML("includes/head.html", "head", "head");

        await loadHTML("includes/header.html", "#header-placeholder");

        await loadHTML("includes/footer.html", "#footer-placeholder");

        loadFavicon();

        // Avisar aos outros scripts que os includes terminaram
        window.includesReady = true;

        document.dispatchEvent(new Event("includesLoaded"));

        console.log("Para'Ná Petshop: cabeçalho, rodapé e favicon carregados!");
    }

    init();

})();
