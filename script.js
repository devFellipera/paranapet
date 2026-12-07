
(() => {
    "use strict";

    // WHATSAPP DA LOJA
    const WHATSAPP = "5500000000000";

    // ELEMENTOS DO CARRINHO
    const cart = [];

    const cartButton = document.getElementById("cartButton");
    const cartDrawer = document.getElementById("cartDrawer");
    const cartOverlay = document.getElementById("cartOverlay");
    const cartItems = document.getElementById("cartItems");

    // FORMATAÇÃO DE VALORES
    function money(value) {
        return value.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
        });
    }

    // ABRIR CARRINHO
    function openCart() {
        cartDrawer.classList.add("active");
        cartOverlay.classList.add("active");
    }

    // FECHAR CARRINHO
    function closeCart() {
        cartDrawer.classList.remove("active");
        cartOverlay.classList.remove("active");
    }

    // ATUALIZAR CARRINHO
    function renderCart() {
        const count = cart.reduce(
            (sum, item) => sum + item.quantity, 0
        );

        const total = cart.reduce(
            (sum, item) => sum + item.price * item.quantity, 0
        );

        document.getElementById("cartCount").textContent = count;
        document.getElementById("cartTotal").textContent = money(total);

        if (!cart.length) {
            cartItems.innerHTML =
                '<p class="cart-empty">Seu carrinho está vazio.</p>';
            return;
        }

        cartItems.innerHTML = cart.map((item, index) => `
            <div class="cart-item">
                <div>
                    <strong>${item.name}</strong>
                    <small>${money(item.price)} cada</small>

                    <div class="quantity">
                        <button data-action="minus" data-index="${index}">−</button>
                        <span>${item.quantity}</span>
                        <button data-action="plus" data-index="${index}">+</button>
                    </div>
                </div>

                <div class="cart-item-side">
                    <strong>${money(item.price * item.quantity)}</strong>
                    <button class="remove-item"
                        data-action="remove"
                        data-index="${index}">
                        Remover
                    </button>
                </div>
            </div>
        `).join("");
    }

    // ADICIONAR PRODUTOS
    document.querySelectorAll(".add-cart").forEach(button => {
        button.addEventListener("click", () => {
            const name = button.dataset.name;
            const price = Number(button.dataset.price);

            const existing = cart.find(item => item.name === name);

            if (existing) {
                existing.quantity++;
            } else {
                cart.push({
                    name,
                    price,
                    quantity: 1
                });
            }

            renderCart();
            openCart();
        });
    });

    // CONTROLES DE QUANTIDADE E REMOÇÃO
    cartItems.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");

        if (!button) return;

        const index = Number(button.dataset.index);
        const action = button.dataset.action;
        const item = cart[index];

        if (!item) return;

        if (action === "plus") {
            item.quantity++;
        }

        if (action === "minus") {
            item.quantity--;

            if (item.quantity <= 0) {
                cart.splice(index, 1);
            }
        }

        if (action === "remove") {
            cart.splice(index, 1);
        }

        renderCart();
    });

    // EVENTOS DO CARRINHO
    cartButton.addEventListener("click", openCart);

    document.getElementById("closeCart")
        .addEventListener("click", closeCart);

    cartOverlay.addEventListener("click", closeCart);

    // FINALIZAR PEDIDO
    document.getElementById("checkoutButton")
        .addEventListener("click", () => {

            if (!cart.length) {
                alert("Adicione produtos ao carrinho primeiro!");
                return;
            }

            if (WHATSAPP === "5500000000000") {
                alert("Configure o WhatsApp da loja no script.js antes de receber pedidos.");
                return;
            }

            const total = cart.reduce(
                (sum, item) => sum + item.price * item.quantity, 0
            );

            let message =
                "Olá! Gostaria de fazer um pedido na Paraná Petshop:\n\n";

            cart.forEach(item => {
                message +=
                    `${item.quantity}x ${item.name} - ${money(item.price * item.quantity)}\n`;
            });

            message += `\nTOTAL: ${money(total)}`;
            message += "\n\nAguardo confirmação do pedido!";

            window.open(
                `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`,
                "_blank"
            );
        });

    // PESQUISA DE PRODUTOS
    const searchInput = document.getElementById("searchInput");

    function searchProducts() {
        const term = searchInput.value
            .trim()
            .toLocaleLowerCase("pt-BR");

        let visible = 0;

        document.querySelectorAll("#allProducts .product-card")
            .forEach(card => {

                const match = card.textContent
                    .toLocaleLowerCase("pt-BR")
                    .includes(term);

                card.hidden = !match;

                if (match) visible++;
            });

        document.getElementById("emptySearch").hidden = visible > 0;

        document.getElementById("produtos").scrollIntoView({
            behavior: "smooth"
        });
    }

    document.getElementById("searchButton")
        .addEventListener("click", searchProducts);

    searchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            searchProducts();
        }
    });

    // FAVORITOS
    document.querySelectorAll(".favorite").forEach(button => {
        button.addEventListener("click", () => {
            button.classList.toggle("favorited");

            button.textContent =
                button.classList.contains("favorited") ? "♥" : "♡";
        });
    });

    // INICIALIZAÇÃO
    renderCart();

})();
