
(() => {
    "use strict";

    const catalog = document.body.dataset.catalog;

    if (catalog !== "Cachorros") return;

    const products = [
        {
            id: 1,
            name: "Ração Premium para Cães Adultos 10kg",
            category: "Rações",
            price: 119.90,
            image: "https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=500"
        },
        {
            id: 2,
            name: "Ração para Filhotes 3kg",
            category: "Rações",
            price: 69.90,
            image: "https://images.unsplash.com/photo-1582798358481-d199fb7347bb?w=500"
        },
        {
            id: 3,
            name: "Petisco Natural para Cachorros",
            category: "Petiscos",
            price: 19.90,
            image: "https://images.unsplash.com/photo-1601758123927-196e8c6e6b1d?w=500"
        },
        {
            id: 4,
            name: "Biscoito para Cães 500g",
            category: "Petiscos",
            price: 14.90,
            image: "https://images.unsplash.com/photo-1582798358481-d199fb7347bb?w=500"
        },
        {
            id: 5,
            name: "Brinquedo Mordedor para Cães",
            category: "Brinquedos",
            price: 29.90,
            image: "https://images.unsplash.com/photo-1535294435445-d7249524ef2e?w=500"
        },
        {
            id: 6,
            name: "Caminha Confortável para Cachorro",
            category: "Acessórios",
            price: 89.90,
            image: "https://images.unsplash.com/photo-1541599540903-216a46ca1dc0?w=500"
        },
        {
            id: 7,
            name: "Shampoo para Cachorros 500ml",
            category: "Higiene",
            price: 24.90,
            image: "https://images.unsplash.com/photo-1601758123927-196e8c6e6b1d?w=500"
        },
        {
            id: 8,
            name: "Coleira Ajustável para Cães",
            category: "Acessórios",
            price: 34.90,
            image: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=500"
        }
    ];

    const $ = id => document.getElementById(id);

    const money = value =>
        value.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
        });

    let filter = "todos";
    let search = "";
    let sort = "default";
    let cart = [];

    function renderProducts() {
        let list = products.filter(product => {
            const matchesCategory =
                filter === "todos" || product.category === filter;

            const matchesSearch =
                product.name.toLowerCase().includes(search);

            return matchesCategory && matchesSearch;
        });

        if (sort === "low") {
            list.sort((a, b) => a.price - b.price);
        }

        if (sort === "high") {
            list.sort((a, b) => b.price - a.price);
        }

        if (sort === "name") {
            list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        }

        $("productCount").textContent =
            `${list.length} produto(s) encontrado(s)`;

        $("emptySearch").hidden = list.length > 0;

        $("catalogProducts").innerHTML = list.map(product => `
            <article class="product-card">
                <div class="product-image">
                    <img src="${product.image}" alt="${product.name}" loading="lazy">
                </div>

                <div class="product-info">
                    <small>${product.category.toUpperCase()}</small>
                    <h3>${product.name}</h3>
                    <div class="price">${money(product.price)}</div>

                    <small class="installment">
                        Consulte condições de pagamento
                    </small>

                    <button class="add-cart" data-add="${product.id}">
                        ADICIONAR AO CARRINHO
                    </button>
                </div>
            </article>
        `).join("");

        document.querySelectorAll("[data-add]").forEach(button => {
            button.addEventListener("click", () => {
                addToCart(Number(button.dataset.add));
            });
        });
    }

    document.querySelectorAll("[data-filter]").forEach(button => {
        button.addEventListener("click", () => {
            filter = button.dataset.filter;

            document.querySelectorAll("[data-filter]").forEach(item => {
                item.classList.toggle("active", item === button);
            });

            renderProducts();
        });
    });

    $("searchInput").addEventListener("input", event => {
        search = event.target.value.trim().toLowerCase();
        renderProducts();
    });

    $("searchButton").addEventListener("click", () => {
        $("searchInput").focus();
    });

    $("sortProducts").addEventListener("change", event => {
        sort = event.target.value;
        renderProducts();
    });

    function addToCart(id) {
        const product = products.find(item => item.id === id);
        if (!product) return;

        const existing = cart.find(item => item.id === id);

        if (existing) {
            existing.quantity++;
        } else {
            cart.push({ ...product, quantity: 1 });
        }

        renderCart();
        openCart();
    }

    function renderCart() {
        const count = cart.reduce((sum, item) => sum + item.quantity, 0);

        const total = cart.reduce(
            (sum, item) => sum + item.price * item.quantity, 0
        );

        $("cartCount").textContent = count;
        $("cartTotal").textContent = money(total);

        $("cartItems").innerHTML = cart.length
            ? cart.map(item => `
                <div class="cart-item">
                    <div>
                        <strong>${item.name}</strong>
                        <small>${money(item.price)} cada</small>

                        <div class="quantity">
                            <button data-minus="${item.id}">−</button>
                            <span>${item.quantity}</span>
                            <button data-plus="${item.id}">+</button>
                        </div>
                    </div>

                    <div class="cart-item-side">
                        <strong>${money(item.price * item.quantity)}</strong>
                        <button class="remove-item" data-remove="${item.id}">
                            Remover
                        </button>
                    </div>
                </div>
            `).join("")
            : '<p class="cart-empty">Seu carrinho está vazio.</p>';

        document.querySelectorAll("[data-plus]").forEach(button => {
            button.onclick = () => changeQuantity(Number(button.dataset.plus), 1);
        });

        document.querySelectorAll("[data-minus]").forEach(button => {
            button.onclick = () => changeQuantity(Number(button.dataset.minus), -1);
        });

        document.querySelectorAll("[data-remove]").forEach(button => {
            button.onclick = () => removeItem(Number(button.dataset.remove));
        });
    }

    function changeQuantity(id, amount) {
        const item = cart.find(product => product.id === id);
        if (!item) return;

        item.quantity += amount;

        if (item.quantity <= 0) {
            removeItem(id);
            return;
        }

        renderCart();
    }

    function removeItem(id) {
        cart = cart.filter(item => item.id !== id);
        renderCart();
    }

    function openCart() {
        $("cartDrawer").classList.add("active");
        $("cartOverlay").classList.add("active");
    }

    function closeCart() {
        $("cartDrawer").classList.remove("active");
        $("cartOverlay").classList.remove("active");
    }

    $("cartButton").addEventListener("click", openCart);
    $("closeCart").addEventListener("click", closeCart);
    $("cartOverlay").addEventListener("click", closeCart);

    $("checkoutButton").addEventListener("click", () => {
        if (!cart.length) {
            alert("Seu carrinho está vazio.");
            return;
        }

        const phone = "5500000000000";

        const lines = cart.map(item =>
            `${item.quantity}x ${item.name} - ${money(item.price * item.quantity)}`
        );

        const total = cart.reduce(
            (sum, item) => sum + item.price * item.quantity, 0
        );

        const message = [
            "Olá! Quero fazer um pedido na Paraná Petshop:",
            "",
            ...lines,
            "",
            `Total: ${money(total)}`
        ].join("\n");

        window.open(
            `https://wa.me/${phone}?text=${encodeURIComponent(message)}`,
            "_blank"
        );
    });

    renderProducts();
    renderCart();

})();
