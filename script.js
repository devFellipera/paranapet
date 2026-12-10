
(() => {
    "use strict";

    // =========================================
    // AGUARDA OS INCLUDES
    // =========================================

    function startApp() {
        // =========================================
        // PESQUISA DA PÁGINA INICIAL
        // =========================================

        const searchInput = document.getElementById("searchInput");
        const searchButton = document.getElementById("searchButton");

        function searchProducts() {
            if (!searchInput) return;

            const term = searchInput.value
                .trim()
                .toLocaleLowerCase("pt-BR");

            const products = document.querySelectorAll(
                "#allProducts .product-card"
            );

            let visible = 0;

            products.forEach(card => {
                const match = card.textContent
                    .toLocaleLowerCase("pt-BR")
                    .includes(term);

                card.hidden = !match;

                if (match) visible++;
            });

            const emptySearch = document.getElementById("emptySearch");

            if (emptySearch) {
                emptySearch.hidden = visible > 0;
            }

            document.getElementById("produtos")?.scrollIntoView({
                behavior: "smooth"
            });
        }

        searchButton?.addEventListener("click", searchProducts);

        searchInput?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                searchProducts();
            }
        });

        // =========================================
        // FAVORITOS
        // =========================================

        document.addEventListener("click", event => {
            const button = event.target.closest(".favorite");

            if (!button) return;

            button.classList.toggle("favorited");

            button.textContent =
                button.classList.contains("favorited") ? "♥" : "♡";
        });

        console.log("Para'Ná Petshop: funções complementares inicializadas.");
    }

    // =========================================
    // INICIALIZAÇÃO
    // =========================================

    if (window.includesReady) {
        startApp();
    } else {
        document.addEventListener("includesLoaded", startApp, {
            once: true
        });
    }

})();
