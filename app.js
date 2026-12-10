
(() => {
    "use strict";

    // ==========================================
    // 1. CONFIGURAÇÃO DO SUPABASE
    // ==========================================

    const config = window.PARANA_CONFIG;

    if (!config?.supabaseUrl || !config?.supabaseKey) {
        console.error("Paraná Petshop: configuração do Supabase não encontrada.");
        return;
    }

    if (!window.supabase) {
        console.error("Paraná Petshop: biblioteca Supabase não carregada.");
        return;
    }

    const supabaseClient = window.supabase.createClient(
        config.supabaseUrl,
        config.supabaseKey
    );

    // ==========================================
    // 2. IDENTIFICAÇÃO DA PÁGINA
    // ==========================================

    function normalize(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toLowerCase();
    }

    const catalogElement = document.body?.dataset?.catalog || "";
    const isHome =
        document.body?.dataset?.page === "home" || !catalogElement;

    const catalogMap = {
        cachorros: "cachorro",
        cachorro: "cachorro",
        gatos: "gato",
        gato: "gato",
        aves: "ave",
        ave: "ave",
        peixes: "peixe",
        peixe: "peixe",
        acessorios: "acessorio",
        acessorio: "acessorio"
    };

    const catalogSlug = catalogMap[normalize(catalogElement)];

    if (!isHome && !catalogSlug) {
        console.error(
            "Paraná Petshop: catálogo inválido. Verifique o data-catalog do HTML.",
            catalogElement
        );
        return;
    }

    // ==========================================
    // 3. ELEMENTOS E UTILITÁRIOS
    // ==========================================

    const $ = id => document.getElementById(id);

    const money = value =>
        Number(value || 0).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
        });

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // ==========================================
    // 4. ESTADO E PERSISTÊNCIA DO CARRINHO
    // ==========================================

    let products = [];
    let filter = "todos";
    let search = "";
    let sort = "default";

    const CART_STORAGE_KEY = "paranapet_cart_v1";

    function carregarCarrinhoSalvo() {
        try {
            const saved = localStorage.getItem(CART_STORAGE_KEY);

            if (!saved) return [];

            const parsed = JSON.parse(saved);

            if (!Array.isArray(parsed)) return [];

            return parsed
                .filter(item =>
                    item &&
                    item.id !== undefined &&
                    item.name &&
                    Number(item.price) >= 0 &&
                    Number(item.quantity) > 0
                )
                .map(item => ({
                    ...item,
                    price: Number(item.price),
                    quantity: Number(item.quantity)
                }));

        } catch (error) {
            console.error("Erro ao recuperar carrinho:", error);
            return [];
        }
    }

    let cart = carregarCarrinhoSalvo();

    function salvarCarrinho() {
        try {
            localStorage.setItem(
                CART_STORAGE_KEY,
                JSON.stringify(cart)
            );
        } catch (error) {
            console.error("Erro ao salvar carrinho:", error);
        }
    }

    // ==========================================
    // 5. CONVERTER PRODUTOS
    // ==========================================

    function prepareProducts(data) {
        return (data || []).map(product => {
            const price = Number(product.price || 0);

            const promotionalPrice =
                product.promotional_price !== null
                    ? Number(product.promotional_price)
                    : null;

            const hasPromotion =
                promotionalPrice !== null &&
                promotionalPrice > 0 &&
                promotionalPrice < price;

            return {
                ...product,
                price,
                promotional_price: promotionalPrice,
                finalPrice: hasPromotion ? promotionalPrice : price,
                category: product.subcategory || "Geral",
                image: product.image_url || ""
            };
        });
    }

    // ==========================================
    // 6. BUSCAR PRODUTOS NO SUPABASE
    // ==========================================

    async function fetchProducts() {
        const { data, error } = await supabaseClient
            .from("products")
            .select(`
                id,
                name,
                description,
                category_id,
                subcategory,
                price,
                promotional_price,
                image_url,
                available,
                active,
                featured,
                show_on_home,
                display_order,
                created_at
            `)
            .eq("available", true)
            .eq("active", true)
            .order("display_order", { ascending: true })
            .order("created_at", { ascending: false });

        if (error) throw error;

        return prepareProducts(data);
    }

    // ==========================================
    // 7. CARREGAR PÁGINA INICIAL
    // ==========================================

    async function loadHomeProducts() {
        const featuredContainer = $("featuredProducts");
        const allContainer = $("allProducts");

        if (!featuredContainer && !allContainer) {
            console.error(
                "Paraná Petshop: elementos featuredProducts e allProducts não encontrados."
            );
            return;
        }

        if (featuredContainer) {
            featuredContainer.innerHTML = "<p>Carregando ofertas...</p>";
        }

        if (allContainer) {
            allContainer.innerHTML = "<p>Carregando produtos...</p>";
        }

        try {
            products = await fetchProducts();

            const featuredProducts = products.filter(
                product => product.featured === true
            );

            const homeProducts = products.filter(
                product => product.show_on_home === true
            );

            renderProductCards(featuredContainer, featuredProducts);
            renderProductCards(allContainer, homeProducts);

            console.log("Paraná Petshop: página inicial carregada.", {
                total: products.length,
                ofertas: featuredProducts.length,
                produtosNaVitrine: homeProducts.length
            });

        } catch (error) {
            console.error(
                "Erro ao carregar produtos da página inicial:",
                error
            );

            if (featuredContainer) {
                featuredContainer.innerHTML = `
                    <p class="catalog-error">
                        Não foi possível carregar as ofertas.
                    </p>
                `;
            }

            if (allContainer) {
                allContainer.innerHTML = `
                    <p class="catalog-error">
                        Não foi possível carregar os produtos.
                    </p>
                `;
            }
        }
    }

    // ==========================================
    // 8. CARREGAR CATÁLOGO
    // ==========================================

    async function loadCatalogProducts() {
        const container = $("catalogProducts");

        if (!container) {
            console.error(
                "Paraná Petshop: elemento catalogProducts não encontrado."
            );
            return;
        }

        container.innerHTML = "<p>Carregando produtos...</p>";

        try {
            const { data: category, error: categoryError } =
                await supabaseClient
                    .from("categories")
                    .select("id, name, slug")
                    .eq("slug", catalogSlug)
                    .eq("active", true)
                    .maybeSingle();

            if (categoryError) throw categoryError;

            if (!category) {
                throw new Error(
                    `Categoria "${catalogSlug}" não encontrada ou inativa.`
                );
            }

            const { data, error } = await supabaseClient
                .from("products")
                .select(`
                    id,
                    name,
                    description,
                    category_id,
                    subcategory,
                    price,
                    promotional_price,
                    image_url,
                    available,
                    active,
                    featured,
                    show_on_home,
                    display_order,
                    created_at
                `)
                .eq("category_id", category.id)
                .eq("available", true)
                .eq("active", true)
                .order("display_order", { ascending: true })
                .order("created_at", { ascending: false });

            if (error) throw error;

            products = prepareProducts(data);

            renderFilters();
            renderCatalogProducts();

            console.log(
                `Paraná Petshop: ${products.length} produto(s) carregado(s) no catálogo ${catalogSlug}.`
            );

        } catch (error) {
            console.error("Erro ao carregar catálogo:", error);

            products = [];

            container.innerHTML = `
                <p class="catalog-error">
                    Não foi possível carregar os produtos.
                    Tente novamente mais tarde.
                </p>
            `;

            if ($("productCount")) {
                $("productCount").textContent =
                    "Erro ao carregar produtos";
            }
        }
    }

    // ==========================================
    // 9. FILTROS DE SUBCATEGORIA
    // ==========================================

    function renderFilters() {
        document.querySelectorAll("[data-filter]").forEach(button => {
            const value = button.dataset.filter;

            if (normalize(value) === "todos") {
                button.hidden = false;
                button.classList.toggle("active", filter === "todos");
                return;
            }

            const exists = products.some(product =>
                normalize(product.category) === normalize(value)
            );

            button.hidden = !exists;

            button.classList.toggle(
                "active",
                normalize(filter) === normalize(value)
            );
        });
    }

    // ==========================================
    // 10. EXIBIR CARDS DOS PRODUTOS
    // ==========================================

    function renderProductCards(container, list) {
        if (!container) return;

        if (!list.length) {
            container.innerHTML = `
                <p class="catalog-empty">
                    Nenhum produto disponível nesta seção.
                </p>
            `;
            return;
        }

        container.innerHTML = list.map(product => {
            const name = escapeHTML(product.name);
            const category = escapeHTML(product.category);
            const description = escapeHTML(product.description || "");
            const image = escapeHTML(product.image);

            const hasPromotion =
                product.promotional_price !== null &&
                product.promotional_price > 0 &&
                product.promotional_price < product.price;

            const priceHTML = hasPromotion
                ? `
                    <div class="old-price">${money(product.price)}</div>
                    <div class="price">${money(product.finalPrice)}</div>
                `
                : `<div class="price">${money(product.finalPrice)}</div>`;

            const imageHTML = image
                ? `<img src="${image}" alt="${name}" loading="lazy">`
                : `<div class="product-no-image">Sem imagem</div>`;

            return `
                <article class="product-card">

                    <div class="product-image">
                        ${imageHTML}
                    </div>

                    <div class="product-info">

                        <small>${category.toUpperCase()}</small>

                        <h3>${name}</h3>

                        ${description
                            ? `<p class="product-description">${description}</p>`
                            : ""
                        }

                        ${priceHTML}

                        <small class="installment">
                            Consulte condições de pagamento
                        </small>

                        <button
                            type="button"
                            class="add-cart"
                            data-add="${escapeHTML(product.id)}"
                        >
                            ADICIONAR AO CARRINHO
                        </button>

                    </div>
                </article>
            `;
        }).join("");
    }

    // ==========================================
    // 11. EXIBIR PRODUTOS DO CATÁLOGO
    // ==========================================

    function renderCatalogProducts() {
        const container = $("catalogProducts");

        if (!container) return;

        let list = products.filter(product => {
            const matchesCategory =
                filter === "todos" ||
                normalize(product.category) === normalize(filter);

            const searchText = normalize([
                product.name,
                product.description,
                product.category
            ].join(" "));

            return matchesCategory && searchText.includes(search);
        });

        if (sort === "low") {
            list.sort((a, b) => a.finalPrice - b.finalPrice);
        }

        if (sort === "high") {
            list.sort((a, b) => b.finalPrice - a.finalPrice);
        }

        if (sort === "name") {
            list.sort((a, b) =>
                a.name.localeCompare(b.name, "pt-BR")
            );
        }

        if ($("productCount")) {
            $("productCount").textContent =
                `${list.length} produto(s) encontrado(s)`;
        }

        if ($("emptySearch")) {
            $("emptySearch").hidden = list.length > 0;
        }

        renderProductCards(container, list);
    }

    // ==========================================
    // 12. BUSCA E FILTROS
    // ==========================================

    function aplicarBuscaHome() {
        const containers = [
            $("featuredProducts"),
            $("allProducts")
        ];

        containers.forEach(container => {
            if (!container) return;

            container.querySelectorAll(".product-card").forEach(card => {
                const content = normalize(card.textContent);
                card.hidden = !content.includes(search);
            });
        });
    }

    function atualizarBusca() {
        if (isHome) {
            aplicarBuscaHome();
        } else {
            renderCatalogProducts();
        }
    }

    // ==========================================
    // 13. CÁLCULO DO CARRINHO
    // ==========================================

    function calcularValoresCarrinho() {
        const subtotal = cart.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        // Frete grátis a partir de R$ 30,00.
        // Abaixo de R$ 30,00, o frete custa R$ 8,99.
        const frete = subtotal === 0 || subtotal >= 30
            ? 0
            : 2.99;

        const total = subtotal + frete;

        return {
            subtotal,
            frete,
            total
        };
    }

    // ==========================================
    // 14. ATUALIZAR EXIBIÇÃO DO CARRINHO
    // ==========================================

    function renderCart() {
        const count = cart.reduce(
            (sum, item) => sum + item.quantity,
            0
        );

        const { subtotal, frete, total } =
            calcularValoresCarrinho();

        if ($("cartCount")) {
            $("cartCount").textContent = count;
        }

        if ($("cartTotal")) {
            $("cartTotal").innerHTML = `
                <div class="cart-summary">

                    <div class="cart-summary-line">
                        <span>Subtotal</span>
                        <strong>${money(subtotal)}</strong>
                    </div>

                    <div class="cart-summary-line">
                        <span>Frete</span>
                        <strong>
                            ${frete === 0 ? "Grátis" : money(frete)}
                        </strong>
                    </div>

                    <div class="cart-summary-line cart-grand-total">
                        <span>Total</span>
                        <strong>${money(total)}</strong>
                    </div>

                </div>
            `;
        }

        const cartItems = $("cartItems");

        if (!cartItems) return;

        cartItems.innerHTML = cart.length
            ? cart.map(item => `
                <div class="cart-item">

                    <div>
                        <strong>${escapeHTML(item.name)}</strong>

                        <small>${money(item.price)} cada</small>

                        <div class="quantity">
                            <button
                                type="button"
                                data-minus="${escapeHTML(item.id)}"
                            >−</button>

                            <span>${item.quantity}</span>

                            <button
                                type="button"
                                data-plus="${escapeHTML(item.id)}"
                            >+</button>
                        </div>
                    </div>

                    <div class="cart-item-side">
                        <strong>
                            ${money(item.price * item.quantity)}
                        </strong>

                        <button
                            type="button"
                            class="remove-item"
                            data-remove="${escapeHTML(item.id)}"
                        >
                            Remover
                        </button>
                    </div>

                </div>
            `).join("")
            : '<p class="cart-empty">Seu carrinho está vazio.</p>';
    }

    // ==========================================
    // 15. ADICIONAR E REMOVER PRODUTOS
    // ==========================================

    function addToCart(id) {
        const product = products.find(
            item => String(item.id) === String(id)
        );

        if (!product) {
            console.error("Produto não encontrado:", id);
            return;
        }

        const existing = cart.find(
            item => String(item.id) === String(id)
        );

        if (existing) {
            existing.quantity++;
        } else {
            cart.push({
                ...product,
                price: product.finalPrice,
                quantity: 1
            });
        }

        salvarCarrinho();
        renderCart();
        openCart();
    }

    function changeQuantity(id, amount) {
        const item = cart.find(
            product => String(product.id) === String(id)
        );

        if (!item) return;

        item.quantity += amount;

        if (item.quantity <= 0) {
            removeItem(id);
            return;
        }

        salvarCarrinho();
        renderCart();
    }

    function removeItem(id) {
        cart = cart.filter(
            item => String(item.id) !== String(id)
        );

        salvarCarrinho();
        renderCart();
    }

    // ==========================================
    // 16. ABRIR E FECHAR CARRINHO
    // ==========================================

    function openCart() {
        const drawer = $("cartDrawer");
        const overlay = $("cartOverlay");

        if (drawer) drawer.classList.add("active");
        if (overlay) overlay.classList.add("active");

        renderCart();
    }

    function closeCart() {
        const drawer = $("cartDrawer");
        const overlay = $("cartOverlay");

        if (drawer) drawer.classList.remove("active");
        if (overlay) overlay.classList.remove("active");
    }

    // ==========================================
    // 17. CONSULTA AUTOMÁTICA DE CEP - VIACEP
    // ==========================================

    async function buscarEnderecoPorCep() {
        const cepInput = $("deliveryCep");
        const message = $("cepMessage");

        if (!cepInput || !message) return;

        const cep = cepInput.value.replace(/\D/g, "");

        if (cep.length !== 8) {
            message.textContent =
                "Digite um CEP válido com 8 números.";
            message.style.color = "#e32636";
            return;
        }

        message.textContent = "Buscando endereço...";
        message.style.color = "";

        try {
            const response = await fetch(
                `https://viacep.com.br/ws/${cep}/json/`
            );

            if (!response.ok) {
                throw new Error("Falha na consulta do CEP.");
            }

            const data = await response.json();

            if (data.erro) {
                throw new Error("CEP não encontrado.");
            }

            $("deliveryStreet").value = data.logradouro || "";
            $("deliveryNeighborhood").value = data.bairro || "";
            $("deliveryCity").value = data.localidade || "";
            $("deliveryState").value = data.uf || "";

            message.textContent =
                "Endereço encontrado com sucesso!";
            message.style.color = "#16a34a";

        } catch (error) {
            console.error("Erro ao buscar CEP:", error);

            if ($("deliveryStreet")) $("deliveryStreet").value = "";
            if ($("deliveryNeighborhood")) $("deliveryNeighborhood").value = "";
            if ($("deliveryCity")) $("deliveryCity").value = "";
            if ($("deliveryState")) $("deliveryState").value = "";

            message.textContent =
                error.message || "Não foi possível consultar o CEP.";

            message.style.color = "#e32636";
        }
    }

    // ==========================================
    // 18. FINALIZAR PEDIDO PELO WHATSAPP
    // ==========================================

    function finalizarPedido() {
        if (!cart.length) {
            alert("Seu carrinho está vazio.");
            return;
        }

        const cep = $("deliveryCep")?.value.trim() || "";
        const rua = $("deliveryStreet")?.value.trim() || "";
        const bairro = $("deliveryNeighborhood")?.value.trim() || "";
        const cidade = $("deliveryCity")?.value.trim() || "";
        const estado = $("deliveryState")?.value.trim() || "";
        const numero = $("deliveryNumber")?.value.trim() || "";
        const complemento = $("deliveryComplement")?.value.trim() || "";

        if (
            cep.replace(/\D/g, "").length !== 8 ||
            !rua ||
            !bairro ||
            !cidade ||
            !estado
        ) {
            alert(
                "Informe um CEP válido e busque o endereço antes de continuar."
            );
            $("deliveryCep")?.focus();
            return;
        }

        if (!numero) {
            alert("Informe o número do endereço de entrega.");
            $("deliveryNumber")?.focus();
            return;
        }

        const phone = "5511969563141";

        const { subtotal, frete, total } =
            calcularValoresCarrinho();

        const productLines = cart.map(item =>
            `• ${item.quantity}x ${item.name} — ${money(item.price * item.quantity)}`
        );

        const message = [
            "🐾 *PARANÁ PETSHOP*",
            "━━━━━━━━━━━━━━━━━━━━",
            "",
            "🛍️ *NOVO PEDIDO*",
            "",
            "📦 *PRODUTOS DO PEDIDO*",
            ...productLines,
            "",
            "━━━━━━━━━━━━━━━━━━━━",
            "💰 *RESUMO DO PEDIDO*",
            `Subtotal: ${money(subtotal)}`,
            `🚚 Frete: ${frete === 0 ? "GRÁTIS 🎉" : money(frete)}`,
            `💳 *TOTAL: ${money(total)}*`,
            "━━━━━━━━━━━━━━━━━━━━",
            "",
            "📍 *DADOS DE ENTREGA*",
            `📮 CEP: ${cep}`,
            `🏠 Rua: ${rua}`,
            `🔢 Número: ${numero}`,
            `📌 Bairro: ${bairro}`,
            `🌆 Cidade: ${cidade} - ${estado}`,
            complemento ? `📝 Complemento: ${complemento}` : "",
            "",
            "🙏 Obrigado por escolher a Paraná Petshop!",
            "Aguardo a confirmação do pedido. 😊"
        ]
            .filter(Boolean)
            .join("\n");

        const whatsappURL =
            `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

        window.open(whatsappURL, "_blank");
    }

    // ==========================================
    // 19. EVENTOS GERAIS
    // ==========================================

    // Delegação: funciona mesmo com elementos carregados
    // posteriormente pelos includes.

    document.addEventListener("click", event => {

        const addButton = event.target.closest("[data-add]");

        if (addButton) {
            addToCart(addButton.dataset.add);
            return;
        }

        const plusButton = event.target.closest("[data-plus]");

        if (plusButton) {
            changeQuantity(plusButton.dataset.plus, 1);
            return;
        }

        const minusButton = event.target.closest("[data-minus]");

        if (minusButton) {
            changeQuantity(minusButton.dataset.minus, -1);
            return;
        }

        const removeButton = event.target.closest("[data-remove]");

        if (removeButton) {
            removeItem(removeButton.dataset.remove);
            return;
        }

        const filterButton = event.target.closest("[data-filter]");

        if (filterButton) {
            filter = filterButton.dataset.filter;

            document.querySelectorAll("[data-filter]").forEach(item => {
                item.classList.toggle("active", item === filterButton);
            });

            renderCatalogProducts();
            return;
        }

        if (event.target.closest("#cartButton")) {
            event.preventDefault();
            openCart();
            return;
        }

        if (event.target.closest("#closeCart")) {
            closeCart();
            return;
        }

        if (event.target.closest("#cartOverlay")) {
            closeCart();
            return;
        }

        if (event.target.closest("#searchCepButton")) {
            event.preventDefault();
            buscarEnderecoPorCep();
            return;
        }

        if (event.target.closest("#searchButton")) {
            event.preventDefault();
            $("searchInput")?.focus();
            atualizarBusca();
            return;
        }

        if (event.target.closest("#checkoutButton")) {
            event.preventDefault();
            finalizarPedido();
        }
    });

    // Busca e formatação de CEP.
    document.addEventListener("input", event => {

        if (event.target.matches("#searchInput")) {
            search = normalize(event.target.value);
            atualizarBusca();
            return;
        }

        if (event.target.matches("#deliveryCep")) {
            let cep = event.target.value
                .replace(/\D/g, "")
                .slice(0, 8);

            if (cep.length > 5) {
                cep = cep.replace(
                    /^(\d{5})(\d{1,3})$/,
                    "$1-$2"
                );
            }

            event.target.value = cep;
        }
    });

    // Ordenação do catálogo.
    document.addEventListener("change", event => {
        if (event.target.matches("#sortProducts")) {
            sort = event.target.value;
            renderCatalogProducts();
        }
    });

    // Atualiza o carrinho depois que os includes forem carregados.
    document.addEventListener("includesLoaded", () => {
        renderCart();
    });

    // ==========================================
    // 20. INICIALIZAÇÃO
    // ==========================================

    renderCart();

    if (isHome) {
        console.log("Paraná Petshop: iniciando página inicial.");
        loadHomeProducts();
    } else {
        console.log(
            `Paraná Petshop: iniciando catálogo ${catalogSlug}.`
        );
        loadCatalogProducts();
    }

})();
